const { z } = require("zod");

const objectId = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Must be a valid id");

const signupSchema = z.object({
  username: z
    .string({ required_error: "Username is required" })
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9_]{3,30}$/,
      "Username must be 3-30 characters: lowercase letters, digits, underscore"
    ),
  password: z
    .string({ required_error: "Password is required" })
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password must be at most 128 characters")
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/,
      "Password must include lowercase, uppercase, a digit and a special character"
    ),
  firstname: z.string().trim().min(1, "First name is required").max(50),
  lastname: z.string().trim().min(1, "Last name is required").max(50),
});

// Login deliberately does NOT re-apply the complexity regex:
// it would leak the password policy through error messages and lock out
// accounts created under an older policy. Existence checks only.
const loginSchema = z.object({
  username: z.string({ required_error: "Username is required" }).trim().toLowerCase().min(1),
  password: z.string({ required_error: "Password is required" }).min(1),
});

const amount = z
  .number({ required_error: "Amount is required", invalid_type_error: "Amount must be a number" })
  .positive("Amount must be greater than zero")
  .finite();

const transferSchema = z.object({
  targetUserId: objectId,
  amount,
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

const depositSchema = z.object({
  amount,
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

const findUsersQuerySchema = z.object({
  filter: z.string().trim().max(50).optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

module.exports = {
  signupSchema,
  loginSchema,
  transferSchema,
  depositSchema,
  findUsersQuerySchema,
  historyQuerySchema,
};
