require("dotenv").config();
const { z } = require("zod");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("1h"),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  GATEWAY_FAILURE_RATE: z.coerce.number().min(0).max(1).default(0.1),
  GATEWAY_LATENCY_MS: z.coerce.number().int().min(0).default(400),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
});

// Fail fast at boot: a payments service must never start with a broken config
// (e.g. a missing JWT_SECRET would otherwise sign tokens with `undefined`).
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Logger isn't available yet (it depends on config), so use console here only.
  console.error("Invalid environment configuration:");
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

module.exports = parsed.data;
