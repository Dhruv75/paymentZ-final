const crypto = require("crypto");
const env = require("../../config/env");
const logger = require("../../utils/logger");

/**
 * Mock payment gateway adapter.
 * Mirrors the contract of a real PSP (Stripe/Razorpay): network latency,
 * a success/decline response with a gateway reference, and non-determinism.
 * The rest of the codebase depends only on this interface, so swapping in a
 * real provider is a one-file change (adapter pattern).
 */

const DECLINE_REASONS = [
  "insufficient_funds_at_issuer",
  "card_declined",
  "issuer_unavailable",
  "risk_check_failed",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulate charging an external payment method.
 * @param {{ amountPaise: number, reference: string }} params
 * @returns {Promise<{ success: boolean, gatewayRef?: string, reason?: string }>}
 */
async function charge({ amountPaise, reference }) {
  // Simulate variable network latency.
  const latency = env.GATEWAY_LATENCY_MS * (0.5 + Math.random());
  await sleep(latency);

  const declined = Math.random() < env.GATEWAY_FAILURE_RATE;
  if (declined) {
    const reason = DECLINE_REASONS[Math.floor(Math.random() * DECLINE_REASONS.length)];
    logger.warn({ reference, amountPaise, reason }, "Mock gateway declined charge");
    return { success: false, reason };
  }

  const gatewayRef = `mock_ch_${crypto.randomUUID()}`;
  logger.info({ reference, amountPaise, gatewayRef }, "Mock gateway charge succeeded");
  return { success: true, gatewayRef };
}

module.exports = { charge };
