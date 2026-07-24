/**
 * Wraps async route handlers so rejected promises flow into the central
 * Express error middleware instead of crashing the process or hanging
 * the request. Eliminates per-route try/catch boilerplate.
 */
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
