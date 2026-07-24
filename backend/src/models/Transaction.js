const mongoose = require("mongoose");

/**
 * Append-only ledger. Every movement of money — transfers and gateway
 * deposits — produces exactly one immutable record. Balances can be
 * audited/rebuilt from this collection; in a payments system the ledger
 * is the source of truth.
 */
const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["TRANSFER", "DEPOSIT"], required: true },
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED"],
      required: true,
      default: "PENDING",
    },
    amountPaise: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isSafeInteger, message: "amountPaise must be an integer" },
    },
    // Denormalized user ids so history queries never need a join through Account.
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    toUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    // Client-supplied idempotency key. The unique sparse index makes retries
    // (double-click, network replay) structurally incapable of double-charging.
    idempotencyKey: { type: String, unique: true, sparse: true },
    gatewayRef: { type: String },
    failureReason: { type: String },
  },
  { timestamps: true }
);

// Compound indexes matching the history query pattern (by user, newest first).
transactionSchema.index({ fromUserId: 1, createdAt: -1 });
transactionSchema.index({ toUserId: 1, createdAt: -1 });

module.exports = mongoose.model("Transaction", transactionSchema);
