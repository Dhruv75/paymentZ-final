const pino = require("pino");
const env = require("../config/env");

// Structured JSON logs in production (machine-parseable for ELK/Datadog),
// pretty-printed in development. Secrets are redacted at the logger level
// so they can never leak, regardless of call site.
const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      "req.headers.authorization",
      "*.password",
      "*.passwordHash",
      "*.token",
    ],
    censor: "[REDACTED]",
  },
  ...(env.NODE_ENV === "development"
    ? { transport: { target: "pino-pretty", options: { colorize: true } } }
    : {}),
});

module.exports = logger;
