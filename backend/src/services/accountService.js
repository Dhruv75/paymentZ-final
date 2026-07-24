const mongoose = require("mongoose");
const Account = require("../models/Account");
const Transaction = require("../models/Transaction");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const gateway = require("./gateway/mockGateway");
const { toRupees } = require("../utils/money");

async function getBalance(userId) {
  const account = await Account.findOne({ userId }).lean();
  if (!account) throw new AppError(404, "Account not found");
  return { balance: toRupees(account.balancePaise), balancePaise: account.balancePaise };
}

/**
 * Money movement between two accounts.
 *
 * Correctness properties:
 * 1. ATOMIC     — debit, credit and ledger entry commit or roll back together
 *                 (MongoDB multi-document transaction).
 * 2. RACE-SAFE  — the debit is a *conditional* atomic update:
 *                 { balancePaise: { $gte: amount } } + { $inc: -amount }.
 *                 Two concurrent transfers can never both spend the same
 *                 rupee: the check and the write are one server-side op.
 * 3. IDEMPOTENT — an optional client key + unique sparse index turns retries
 *                 into replays of the original result, not double-spends.
 */
async function transfer({ fromUserId, toUserId, amountPaise, idempotencyKey }) {
  if (fromUserId.toString() === toUserId.toString()) {
    throw new AppError(400, "Cannot transfer to your own account");
  }

  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      if (idempotencyKey) {
        const existing = await Transaction.findOne({ idempotencyKey }).session(session);
        if (existing) {
          result = { transaction: existing, replayed: true };
          return;
        }
      }

      // Conditional debit: succeeds only if funds are sufficient *right now*.
      const fromAccount = await Account.findOneAndUpdate(
        { userId: fromUserId, balancePaise: { $gte: amountPaise } },
        { $inc: { balancePaise: -amountPaise } },
        { new: true, session }
      );

      if (!fromAccount) {
        // Distinguish "no account" from "insufficient funds" for the client.
        const exists = await Account.exists({ userId: fromUserId }).session(session);
        throw exists
          ? new AppError(400, "Insufficient funds")
          : new AppError(404, "Account not found");
      }

      const toAccount = await Account.findOneAndUpdate(
        { userId: toUserId },
        { $inc: { balancePaise: amountPaise } },
        { new: true, session }
      );

      if (!toAccount) {
        // Throwing aborts the transaction -> the debit above is rolled back.
        throw new AppError(404, "Recipient account not found");
      }

      const [transaction] = await Transaction.create(
        [
          {
            type: "TRANSFER",
            status: "COMPLETED",
            amountPaise,
            fromUserId,
            toUserId,
            idempotencyKey,
          },
        ],
        { session }
      );

      result = { transaction, newBalancePaise: fromAccount.balancePaise, replayed: false };
    });
    return result;
  } catch (err) {
    // Retry replay race: two identical keys hit create() simultaneously —
    // the unique index rejects one; return the committed original instead.
    if (err && err.code === 11000 && idempotencyKey) {
      const existing = await Transaction.findOne({ idempotencyKey });
      if (existing) return { transaction: existing, replayed: true };
    }
    throw err;
  } finally {
    session.endSession();
  }
}

/**
 * Top-up via the (mock) payment gateway, modeled like a real PSP integration:
 *
 *   1. Write a PENDING ledger entry (intent) — idempotency key reserved here.
 *   2. Call the external gateway (network, can fail/decline).
 *   3. On success: atomically credit the account + mark COMPLETED in one
 *      transaction. On decline: mark FAILED. Money is only credited after
 *      the gateway confirms; the PENDING record is the audit trail either way.
 */
async function deposit({ userId, amountPaise, idempotencyKey }) {
  const account = await Account.findOne({ userId });
  if (!account) throw new AppError(404, "Account not found");

  let intent;
  try {
    intent = await Transaction.create({
      type: "DEPOSIT",
      status: "PENDING",
      amountPaise,
      toUserId: userId,
      idempotencyKey,
    });
  } catch (err) {
    if (err && err.code === 11000 && idempotencyKey) {
      const existing = await Transaction.findOne({ idempotencyKey });
      if (existing) return { transaction: existing, replayed: true };
    }
    throw err;
  }

  const charge = await gateway.charge({
    amountPaise,
    reference: intent._id.toString(),
  });

  if (!charge.success) {
    intent.status = "FAILED";
    intent.failureReason = charge.reason;
    await intent.save();
    throw new AppError(402, "Payment was declined by the gateway", [
      { field: "gateway", message: charge.reason },
    ]);
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await Account.updateOne(
        { _id: account._id },
        { $inc: { balancePaise: amountPaise } },
        { session }
      );
      intent.status = "COMPLETED";
      intent.gatewayRef = charge.gatewayRef;
      await intent.save({ session });
    });
  } catch (err) {
    // Credit failed after a successful charge: flag loudly for reconciliation.
    logger.error(
      { err, transactionId: intent._id, gatewayRef: charge.gatewayRef },
      "CRITICAL: gateway charge succeeded but ledger credit failed — needs reconciliation"
    );
    throw err;
  } finally {
    session.endSession();
  }

  return { transaction: intent, replayed: false };
}

/**
 * Paginated transaction history for a user, enriched with counterparty names.
 * Two round-trips total (txns + batch user lookup) — no N+1 queries.
 */
async function getHistory({ userId, page, limit }) {
  const query = { $or: [{ fromUserId: userId }, { toUserId: userId }] };

  const [transactions, total] = await Promise.all([
    Transaction.find(query).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Transaction.countDocuments(query),
  ]);

  const counterpartyIds = [
    ...new Set(
      transactions
        .flatMap((t) => [t.fromUserId, t.toUserId])
        .filter((id) => id && id.toString() !== userId.toString())
        .map((id) => id.toString())
    ),
  ];

  const users = await User.find({ _id: { $in: counterpartyIds } })
    .select("username firstname lastname")
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const items = transactions.map((t) => {
    const outgoing = t.fromUserId && t.fromUserId.toString() === userId.toString();
    const counterpartyId = outgoing ? t.toUserId : t.fromUserId;
    return {
      id: t._id,
      type: t.type,
      status: t.status,
      direction: t.type === "DEPOSIT" ? "CREDIT" : outgoing ? "DEBIT" : "CREDIT",
      amount: toRupees(t.amountPaise),
      counterparty: counterpartyId ? userMap.get(counterpartyId.toString()) || null : null,
      gatewayRef: t.gatewayRef,
      failureReason: t.failureReason,
      createdAt: t.createdAt,
    };
  });

  return { transactions: items, total, page, pages: Math.ceil(total / limit) || 1 };
}

module.exports = { getBalance, transfer, deposit, getHistory };
