const AppError = require("../utils/AppError");

/**
 * Validation middleware factory. Parses req[source] against a Zod schema and
 * attaches the *sanitized* result to req.validated — handlers never touch raw
 * client input. Failures flow to the central error handler as a 400 with a
 * field-level breakdown.
 */
const validate = (schema, source = "body") => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join(".") || source,
      message: i.message,
    }));
    return next(new AppError(400, "Validation failed", details));
  }
  req.validated = req.validated || {};
  req.validated[source] = result.data;
  next();
};

module.exports = validate;
