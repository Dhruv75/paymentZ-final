const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const Account = require("../models/Account");
const env = require("../config/env");
const AppError = require("../utils/AppError");
const { signToken } = require("../middleware/auth");

// Every new user starts with the same welcome balance (₹1,000).
// Deterministic by design: random balances make ledgers unauditable.
const WELCOME_BALANCE_PAISE = 100000;

// A real bcrypt hash of a throwaway string, used to equalize login timing
// when the username doesn't exist (prevents user-enumeration timing attacks).
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer", 10);

/**
 * Create a user and their account atomically. If the account insert fails,
 * the transaction rolls the user back — no orphaned users without accounts.
 */
async function signup({ username, password, firstname, lastname }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  const session = await mongoose.startSession();
  try {
    let user;
    await session.withTransaction(async () => {
      // No racy find-then-create: the unique index on username is the
      // authority, and a concurrent duplicate surfaces as E11000 -> 409.
      [user] = await User.create(
        [{ username, passwordHash, firstname, lastname }],
        { session }
      );
      await Account.create(
        [{ userId: user._id, balancePaise: WELCOME_BALANCE_PAISE }],
        { session }
      );
    });
    return { user: user.toJSON(), token: signToken(user) };
  } catch (err) {
    if (err && err.code === 11000) {
      throw new AppError(409, "Username is already taken");
    }
    throw err;
  } finally {
    session.endSession();
  }
}

async function login({ username, password }) {
  const user = await User.findOne({ username }).select("+passwordHash");

  // Always run a bcrypt compare, even for unknown usernames, so response
  // timing doesn't reveal which usernames exist.
  const hash = user ? user.passwordHash : DUMMY_HASH;
  const valid = await bcrypt.compare(password, hash);

  if (!user || !valid) {
    // Deliberately vague: never disclose which of the two was wrong.
    throw new AppError(401, "Invalid username or password");
  }

  return { user: user.toJSON(), token: signToken(user) };
}

/** Escape regex metacharacters in user input (blocks ReDoS / regex injection). */
function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Paginated, case-insensitive *prefix* search. Anchored regex on indexed
 * fields uses the B-tree; a non-anchored regex would collection-scan.
 */
async function findUsers({ filter, page, limit, excludeUserId }) {
  const query = { _id: { $ne: excludeUserId } };
  if (filter) {
    const pattern = new RegExp("^" + escapeRegex(filter), "i");
    query.$or = [{ firstname: pattern }, { lastname: pattern }, { username: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(query)
      .select("username firstname lastname") // projection at the DB, not in JS
      .sort({ firstname: 1, _id: 1 })         // stable order for pagination
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    User.countDocuments(query),
  ]);

  return { users, total, page, pages: Math.ceil(total / limit) || 1 };
}

async function getMe(userId) {
  const user = await User.findById(userId).lean({ getters: true });
  if (!user) throw new AppError(404, "User not found");
  delete user.passwordHash;
  delete user.__v;
  return user;
}

module.exports = { signup, login, findUsers, getMe, WELCOME_BALANCE_PAISE };
