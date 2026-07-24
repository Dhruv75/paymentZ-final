/**
 * DB-free unit tests: money math, validation schemas, JWT auth, mock gateway,
 * and every HTTP path that resolves before the database (401s, 400s, 404s).
 * Run: npm run unit   (no MongoDB required)
 */
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "mongodb://127.0.0.1:27017/unit-not-used";
process.env.JWT_SECRET = "unit-test-secret-0123456789-0123456789-01234567";
process.env.GATEWAY_LATENCY_MS = "1";
process.env.LOG_LEVEL = "silent";

let passed = 0, failed = 0;
const assert = (cond, name) => {
  if (cond) { passed++; console.log(`  PASS ${name}`); }
  else { failed++; console.error(`  FAIL ${name}`); }
};
const throws = (fn, name) => {
  try { fn(); failed++; console.error(`  FAIL ${name} (did not throw)`); }
  catch { passed++; console.log(`  PASS ${name}`); }
};

async function main() {
  // ---- money ----
  const { toPaise, toRupees } = require("../src/utils/money");
  assert(toPaise(10) === 1000, "toPaise: 10 -> 1000");
  assert(toPaise(0.01) === 1, "toPaise: 0.01 -> 1 (min unit)");
  assert(toPaise(1234.56) === 123456, "toPaise: 2dp exact");
  assert(toPaise(0.1) + toPaise(0.2) === toPaise(0.3), "integer math: 0.1+0.2 === 0.3");
  throws(() => toPaise(10.999), "toPaise rejects sub-paise precision");
  throws(() => toPaise(-5), "toPaise rejects negative");
  throws(() => toPaise(0), "toPaise rejects zero");
  throws(() => toPaise(NaN), "toPaise rejects NaN");
  throws(() => toPaise(Infinity), "toPaise rejects Infinity");
  throws(() => toPaise("100"), "toPaise rejects string");
  assert(toRupees(123456) === 1234.56, "toRupees roundtrip");

  // ---- validation schemas ----
  const s = require("../src/validation/schemas");
  assert(s.signupSchema.safeParse({ username: "dhruv_k", password: "Str0ng!pass", firstname: "D", lastname: "K" }).success, "signup: valid input accepted");
  assert(!s.signupSchema.safeParse({ username: "ab", password: "Str0ng!pass", firstname: "D", lastname: "K" }).success, "signup: short username rejected");
  assert(!s.signupSchema.safeParse({ username: "dhruv_k", password: "weakpass", firstname: "D", lastname: "K" }).success, "signup: weak password rejected");
  assert(s.loginSchema.safeParse({ username: "dhruv_k", password: "legacy-old-pw" }).success, "login: no complexity re-check (legacy passwords can log in)");
  assert(!s.transferSchema.safeParse({ targetUserId: "nope", amount: 10 }).success, "transfer: malformed ObjectId rejected");
  assert(!s.transferSchema.safeParse({ targetUserId: "a".repeat(24), amount: -1 }).success, "transfer: negative amount rejected");
  assert(s.transferSchema.safeParse({ targetUserId: "a1b2c3d4e5f6a1b2c3d4e5f6", amount: 10.5, idempotencyKey: "k".repeat(12) }).success, "transfer: valid input accepted");
  const q = s.findUsersQuerySchema.safeParse({ limit: "500" });
  assert(!q.success, "find: limit above cap rejected");

  // ---- JWT middleware ----
  const { signToken, requireAuth } = require("../src/middleware/auth");
  const jwt = require("jsonwebtoken");
  const token = signToken({ _id: "a1b2c3d4e5f6a1b2c3d4e5f6" });
  const decoded = jwt.decode(token);
  assert(decoded.sub === "a1b2c3d4e5f6a1b2c3d4e5f6", "JWT: sub claim set");
  assert(decoded.iss === "paymentz-api" && decoded.aud === "paymentz-client", "JWT: issuer/audience pinned");
  assert(!("username" in decoded), "JWT: no PII in payload");

  const call = (headers) => new Promise((resolve) => {
    const req = { headers };
    requireAuth(req, {}, (err) => resolve({ err, req }));
  });
  let r = await call({});
  assert(r.err && r.err.statusCode === 401, "auth: missing header -> 401");
  r = await call({ authorization: "Bearer garbage" });
  assert(r.err && r.err.statusCode === 401, "auth: invalid token -> 401");
  const foreign = jwt.sign({ sub: "x" }, process.env.JWT_SECRET); // no iss/aud
  r = await call({ authorization: `Bearer ${foreign}` });
  assert(r.err && r.err.statusCode === 401, "auth: token without pinned iss/aud rejected");
  r = await call({ authorization: `Bearer ${token}` });
  assert(!r.err && r.req.userId === "a1b2c3d4e5f6a1b2c3d4e5f6", "auth: valid token passes, userId attached");

  // ---- mock gateway ----
  const env = require("../src/config/env");
  const gateway = require("../src/services/gateway/mockGateway");
  env.GATEWAY_FAILURE_RATE = 0;
  let g = await gateway.charge({ amountPaise: 1000, reference: "t1" });
  assert(g.success && g.gatewayRef.startsWith("mock_ch_"), "gateway: success path returns ref");
  env.GATEWAY_FAILURE_RATE = 1;
  g = await gateway.charge({ amountPaise: 1000, reference: "t2" });
  assert(!g.success && typeof g.reason === "string", "gateway: decline path returns reason");
  env.GATEWAY_FAILURE_RATE = 0;

  // ---- HTTP layer (pre-DB paths only) ----
  const app = require("../src/app");
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  const api = async (path, opts = {}) => {
    const res = await fetch(base + path, {
      method: opts.method || "GET",
      headers: { "content-type": "application/json", ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) },
      body: opts.raw ?? (opts.body ? JSON.stringify(opts.body) : undefined),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  };

  r = await api("/health");
  assert(r.status === 200 && r.body.status === "ok", "http: health ok");
  r = await api("/nope");
  assert(r.status === 404, "http: unknown route -> 404 via central handler");
  r = await api("/auth/signup", { method: "POST", raw: "{bad json", body: null });
  assert(r.status === 400 && r.body.message === "Malformed JSON body", "http: malformed JSON -> clean 400");
  r = await api("/account/balance");
  assert(r.status === 401, "http: account routes locked without token");
  r = await api("/account/transfer", { method: "POST", token, body: { targetUserId: "bad", amount: 5 } });
  assert(r.status === 400 && r.body.details?.some((d) => d.field === "targetUserId"), "http: transfer validation with field-level errors");
  r = await api("/auth/signup", { method: "POST", body: { username: "x", password: "weak", firstname: "", lastname: "" } });
  assert(r.status === 400 && Array.isArray(r.body.details), "http: signup validation 400 with details");
  const stringified = JSON.stringify(r.body);
  assert(!stringified.includes("weak"), "http: submitted password not echoed in error response");

  server.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
