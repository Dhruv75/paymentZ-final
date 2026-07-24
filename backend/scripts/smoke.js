/**
 * End-to-end smoke test against an in-memory MongoDB replica set.
 * Run: npm run smoke
 *
 * Verifies the core correctness claims of the system:
 *  - auth flow (signup/login/JWT), password never leaks in responses
 *  - validation rejects malformed & malicious input
 *  - transfers are atomic and race-safe (parallel double-spend attempt)
 *  - idempotency keys replay instead of re-executing
 *  - gateway deposit credits exactly once and writes a ledger entry
 */
const { MongoMemoryReplSet } = require("mongodb-memory-server");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "smoke-test-secret-0123456789-0123456789-0123456789";
process.env.GATEWAY_FAILURE_RATE = "0";
process.env.GATEWAY_LATENCY_MS = "5";
process.env.LOG_LEVEL = "error";

let passed = 0;
let failed = 0;
function assert(cond, name) {
  if (cond) {
    passed++;
    console.log(`  PASS ${name}`);
  } else {
    failed++;
    console.error(`  FAIL ${name}`);
  }
}

async function main() {
  console.log("Starting in-memory MongoDB replica set (transactions enabled)...");
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  process.env.DATABASE_URL = replSet.getUri("paymentz");

  const app = require("../src/app");
  const { connectDB, disconnectDB } = require("../src/config/db");
  await connectDB();
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;

  const api = async (path, { method = "GET", token, body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  // --- health ---
  let r = await api("/health");
  assert(r.status === 200 && r.body.status === "ok", "health endpoint");

  // --- signup ---
  const alice = { username: "alice_01", password: "Str0ng!pass", firstname: "Alice", lastname: "Kumar" };
  const bob = { username: "bob_01", password: "Str0ng!pass", firstname: "Bob", lastname: "Singh" };

  r = await api("/auth/signup", { method: "POST", body: alice });
  assert(r.status === 201 && r.body.token, "signup returns 201 + token");
  assert(!JSON.stringify(r.body).match(/password/i), "no password material in signup response");
  const aliceToken = r.body.token;
  const aliceId = r.body.user._id;

  r = await api("/auth/signup", { method: "POST", body: bob });
  const bobToken = r.body.token;
  const bobId = r.body.user._id;

  r = await api("/auth/signup", { method: "POST", body: alice });
  assert(r.status === 409, "duplicate username -> 409");

  r = await api("/auth/signup", { method: "POST", body: { ...alice, username: "weak_pw", password: "abc" } });
  assert(r.status === 400, "weak password -> 400");

  // --- login ---
  r = await api("/auth/login", { method: "POST", body: { username: alice.username, password: "WrongPass1!" } });
  assert(r.status === 401, "wrong password -> 401");

  r = await api("/auth/login", { method: "POST", body: { username: alice.username, password: alice.password } });
  assert(r.status === 200 && r.body.token, "login works");

  // --- balance & authz ---
  r = await api("/account/balance");
  assert(r.status === 401, "balance without token -> 401");

  r = await api("/account/balance", { token: aliceToken });
  assert(r.status === 200 && r.body.balance === 1000, "welcome balance = 1000.00");

  // --- transfer validation ---
  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: bobId, amount: -50 } });
  assert(r.status === 400, "negative amount -> 400");

  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: aliceId, amount: 10 } });
  assert(r.status === 400, "self-transfer -> 400");

  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: "not-an-id", amount: 10 } });
  assert(r.status === 400, "malformed target id -> 400");

  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: bobId, amount: 10.999 } });
  assert(r.status === 400, "sub-paise precision -> 400");

  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: bobId, amount: 99999 } });
  assert(r.status === 400, "insufficient funds -> 400");

  // --- happy-path transfer ---
  r = await api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: bobId, amount: 250 } });
  assert(r.status === 201 && r.body.balance === 750, "transfer 250: alice balance 750");
  r = await api("/account/balance", { token: bobToken });
  assert(r.body.balance === 1250, "bob credited to 1250");

  // --- THE RACE TEST: 10 parallel transfers of 200 from a 750 balance ---
  // Naive read-check-write would let several through; conditional atomic
  // updates must allow at most 3 (3 x 200 = 600 <= 750).
  const results = await Promise.all(
    Array.from({ length: 10 }, () =>
      api("/account/transfer", { method: "POST", token: aliceToken, body: { targetUserId: bobId, amount: 200 } })
    )
  );
  const successes = results.filter((x) => x.status === 201).length;
  const aliceBal = (await api("/account/balance", { token: aliceToken })).body.balance;
  const bobBal = (await api("/account/balance", { token: bobToken })).body.balance;
  assert(successes === 3, `race: exactly 3 of 10 parallel transfers succeed (got ${successes})`);
  assert(aliceBal === 750 - successes * 200, `race: alice balance consistent (${aliceBal})`);
  assert(aliceBal + bobBal === 2000, `race: money conserved across system (${aliceBal + bobBal})`);

  // --- idempotency ---
  const key = "idem-key-12345678";
  const t1 = await api("/account/transfer", { method: "POST", token: bobToken, body: { targetUserId: aliceId, amount: 100, idempotencyKey: key } });
  const t2 = await api("/account/transfer", { method: "POST", token: bobToken, body: { targetUserId: aliceId, amount: 100, idempotencyKey: key } });
  assert(t1.status === 201 && t1.body.replayed === false, "idempotent transfer: first executes");
  assert(t2.status === 200 && t2.body.replayed === true, "idempotent transfer: retry replays, does not re-execute");
  const bobBal2 = (await api("/account/balance", { token: bobToken })).body.balance;
  assert(bobBal2 === bobBal - 100, "idempotent transfer: debited exactly once");

  // --- gateway deposit ---
  r = await api("/account/deposit", { method: "POST", token: aliceToken, body: { amount: 500, idempotencyKey: "dep-key-12345678" } });
  assert(r.status === 201 && r.body.gatewayRef && r.body.gatewayRef.startsWith("mock_ch_"), "deposit succeeds with gateway ref");
  r = await api("/account/deposit", { method: "POST", token: aliceToken, body: { amount: 500, idempotencyKey: "dep-key-12345678" } });
  assert(r.body.replayed === true, "deposit retry replays");

  // --- history ---
  r = await api("/account/transactions", { token: aliceToken });
  assert(r.status === 200 && r.body.transactions.length > 0, "history returns ledger entries");
  const dep = r.body.transactions.find((t) => t.type === "DEPOSIT");
  assert(dep && dep.status === "COMPLETED" && dep.amount === 500, "deposit appears in ledger");

  // --- user search ---
  r = await api("/users/find?filter=bo", { token: aliceToken });
  assert(r.status === 200 && r.body.users.some((u) => u.username === "bob_01"), "prefix search finds bob");
  r = await api("/users/find?filter=(a%2B)%2B", { token: aliceToken });
  assert(r.status === 200, "regex metacharacters are escaped (no ReDoS/500)");
  r = await api("/users/find");
  assert(r.status === 401, "user search requires auth");

  console.log(`\n${passed} passed, ${failed} failed`);
  server.close();
  await disconnectDB();
  await replSet.stop();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
