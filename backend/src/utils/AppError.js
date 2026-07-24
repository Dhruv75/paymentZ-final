/**
 * Operational error with an HTTP status code.
 * "Operational" = expected failure modes (bad input, insufficient funds)
 * that are safe to expose to clients — as opposed to programmer errors,
 * which the central error handler masks behind a generic 500.
 */
class AppError extends Error {
  constructor(statusCode, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
