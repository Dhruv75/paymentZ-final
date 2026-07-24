/**
 * Seed demo data so a recruiter can log in immediately without signing up.
 * Idempotent: safe to run repeatedly (upserts by username).
 *
 * Run:  node scripts/seed.js       (needs DATABASE_URL + JWT_SECRET in env)
 */
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const env = require("../src/config/env");
const User = require("../src/models/User");
const Account = require("../src/models/Account");

const DEMO_PASSWORD = "Demo@1234";
const DEMO_USERS = [
  { username: "demo_alice", firstname: "Alice", lastname: "Kapoor" },
  { username: "demo_bob", firstname: "Bob", lastname: "Sharma" },
  { username: "demo_charlie", firstname: "Charlie", lastname: "Mehta" },
];
const WELCOME_BALANCE_PAISE = 100000; // ₹1,000

async function main() {
  await mongoose.connect(env.DATABASE_URL);
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, env.BCRYPT_SALT_ROUNDS);

  for (const u of DEMO_USERS) {
    const user = await User.findOneAndUpdate(
      { username: u.username },
      { $set: { ...u, passwordHash } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    await Account.findOneAndUpdate(
      { userId: user._id },
      { $setOnInsert: { balancePaise: WELCOME_BALANCE_PAISE } },
      { upsert: true, new: true }
    );
    console.log(`seeded ${u.username}`);
  }

  console.log(`\nDemo login → password for all: ${DEMO_PASSWORD}`);
  console.log(DEMO_USERS.map((u) => `  ${u.username}`).join("\n"));
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
