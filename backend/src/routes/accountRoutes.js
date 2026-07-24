const express = require("express");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");
const { requireAuth } = require("../middleware/auth");
const {
  transferSchema,
  depositSchema,
  historyQuerySchema,
} = require("../validation/schemas");
const accountService = require("../services/accountService");
const { toPaise, toRupees } = require("../utils/money");

const router = express.Router();

router.use(requireAuth); // every account endpoint requires auth

router.get(
  "/balance",
  asyncHandler(async (req, res) => {
    const { balance } = await accountService.getBalance(req.userId);
    res.json({ balance });
  })
);

router.post(
  "/transfer",
  validate(transferSchema),
  asyncHandler(async (req, res) => {
    const { targetUserId, amount, idempotencyKey } = req.validated.body;
    const result = await accountService.transfer({
      fromUserId: req.userId,
      toUserId: targetUserId,
      amountPaise: toPaise(amount),
      idempotencyKey,
    });

    if (result.replayed) {
      // Same idempotency key seen before: return the original outcome, 200.
      return res.json({
        message: "Duplicate request — original transfer returned",
        transactionId: result.transaction._id,
        replayed: true,
      });
    }

    res.status(201).json({
      message: "Transfer successful",
      transactionId: result.transaction._id,
      balance: toRupees(result.newBalancePaise),
      replayed: false,
    });
  })
);

router.post(
  "/deposit",
  validate(depositSchema),
  asyncHandler(async (req, res) => {
    const { amount, idempotencyKey } = req.validated.body;
    const result = await accountService.deposit({
      userId: req.userId,
      amountPaise: toPaise(amount),
      idempotencyKey,
    });

    if (result.replayed) {
      return res.json({
        message: "Duplicate request — original deposit returned",
        transactionId: result.transaction._id,
        status: result.transaction.status,
        replayed: true,
      });
    }

    const { balance } = await accountService.getBalance(req.userId);
    res.status(201).json({
      message: "Deposit successful",
      transactionId: result.transaction._id,
      gatewayRef: result.transaction.gatewayRef,
      balance,
      replayed: false,
    });
  })
);

router.get(
  "/transactions",
  validate(historyQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.validated.query;
    const result = await accountService.getHistory({ userId: req.userId, page, limit });
    res.json(result);
  })
);

module.exports = router;
