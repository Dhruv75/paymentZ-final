const AppError = require("../utils/AppError");
const logger = require("../utils/logger");

function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Single choke point for every error in the app.
 * - Operational errors (AppError) are returned as-is with their status code.
 * - Known third-party error shapes (Mongo duplicate key, CastError) are
 *   translated to meaningful client responses.
 * - Everything else is logged with full stack and masked as a generic 500 —
 *   internals (driver messages, stack traces) never leak to clients.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  const log = req.log || logger;

  if (err instanceof AppError) {
    if (err.statusCode >= 500) log.error({ err }, err.message);
    return res.status(err.statusCode).json({
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({ message: "Resource already exists" });
  }

  if (err && err.name === "CastError") {
    return res.status(400).json({ message: "Malformed identifier" });
  }

  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Malformed JSON body" });
  }

  log.error({ err }, "Unhandled error");
  return res.status(500).json({ message: "Internal server error" });
}

module.exports = { errorHandler, notFoundHandler };
