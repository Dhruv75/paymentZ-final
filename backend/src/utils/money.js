const AppError = require("./AppError");

/**
 * All monetary values are stored and computed as INTEGER minor units (paise).
 * IEEE-754 floats cannot represent most decimal fractions exactly
 * (0.1 + 0.2 !== 0.3), which is disqualifying for a ledger. Conversion to and
 * from rupees happens only at the API boundary.
 */

/** Convert a rupee amount from the API into integer paise. Rejects >2dp, NaN, Infinity, <= 0. */
function toPaise(rupees) {
  if (typeof rupees !== "number" || !Number.isFinite(rupees)) {
    throw new AppError(400, "Amount must be a finite number");
  }
  const paise = Math.round(rupees * 100);
  // Reject sub-paise precision (e.g. 10.999) instead of silently rounding money.
  if (Math.abs(rupees * 100 - paise) > 1e-6) {
    throw new AppError(400, "Amount cannot have more than 2 decimal places");
  }
  if (paise <= 0) {
    throw new AppError(400, "Amount must be greater than zero");
  }
  if (!Number.isSafeInteger(paise)) {
    throw new AppError(400, "Amount exceeds maximum supported value");
  }
  return paise;
}

/** Convert stored paise back to a rupee number for API responses. */
function toRupees(paise) {
  return paise / 100;
}

module.exports = { toPaise, toRupees };
