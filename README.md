# PaymentZ

A full-stack peer-to-peer payments application built to production engineering standards: atomic money movement, an append-only ledger, idempotent APIs, and a hardened auth flow.

**Stack:** Node.js · Express · MongoDB (Mongoose) · Zod · JWT · Pino — React 18 · React Router · Axios · Vite

---

## Architecture

```
backend/src
├── config/        env validation (fail-fast boot), DB connection
├── models/        User, Account, Transaction (append-only ledger)
├── validation/    Zod schemas — single source of truth for input rules
├── middleware/    auth (JWT), validate (schema factory), central error handler
├── services/      business logic: userService, accountService
│   └── gateway/   mock payment gateway (PSP adapter pattern)
├── routes/        thin HTTP adapters — no business logic
└── utils/         logger (pino), AppError, asyncHandler, money (integer paise)

frontend/src
├── api/           single axios client — JWT injection + central 401 handling
├── context/       AuthContext + session storage facade
├── components/    Layout, ProtectedRoute, Field, Alert
├── pages/         Signin, Signup, Dashboard, SendMoney, History
└── hooks/utils    useDebounce, INR formatting, idempotency keys
```

Request flow: `route → validate(zod) → requireAuth → service → model`, with every error funneled through one error middleware.

## Key engineering decisions

**Race-safe transfers.** The debit is a *conditional atomic update* — `findOneAndUpdate({ userId, balancePaise: { $gte: amount } }, { $inc: { balancePaise: -amount } })` — so the funds check and the write are a single server-side operation. Debit, credit, and ledger entry run inside a MongoDB multi-document transaction: they commit or roll back together. The smoke test fires 10 parallel transfers against a balance that can only cover 3 and asserts exactly 3 succeed with money conserved system-wide.

**Idempotency keys.** Money-moving endpoints accept a client key backed by a unique sparse index. Retries (double-click, network replay) return the original result instead of re-executing — enforced by the database, not application code.

**Integer money.** All amounts are stored as integer paise. Floats (`0.1 + 0.2 !== 0.3`) never touch the ledger; rupee conversion happens only at the API boundary and rejects sub-paise precision.

**Append-only ledger.** Every transfer and deposit writes an immutable `Transaction` record (PENDING → COMPLETED/FAILED). Balances are auditable and history queries use compound indexes (`{fromUserId, createdAt}` / `{toUserId, createdAt}`) with batch counterparty lookup — no N+1.

**Gateway integration modeled like a real PSP.** Deposits write a PENDING intent, call the (mock) gateway, then credit + complete atomically. A gateway success followed by a credit failure logs a CRITICAL reconciliation event. The adapter interface means swapping in Stripe/Razorpay is a one-file change.

**Auth hardening.** bcrypt (cost 12) hashing; `select: false` + `toJSON` transform so hashes can never serialize; JWT with pinned issuer/audience/algorithm and no PII in claims; dummy-hash compare on unknown usernames to equalize login timing; rate-limited credential endpoints; login errors never reveal which field was wrong.

**Defense at every layer.** Zod validation middleware (handlers only see sanitized input) → schema constraints (`min: 0` balance, integer validators, unique indexes) → optimistic concurrency on accounts. Regex input for user search is escaped and anchored (indexed prefix search — no ReDoS, no collection scans, no anonymous enumeration).

**Operational readiness.** Fail-fast env validation; structured pino logs with request correlation IDs and secret redaction; helmet + CORS allowlist + body-size caps; graceful shutdown that drains in-flight requests before closing the DB pool.

## Running it

Multi-document transactions require a **replica set**: use free MongoDB Atlas, or locally `mongod --replSet rs0` then `rs.initiate()` in mongosh.

```bash
# backend
cd backend
cp .env.example .env      # set DATABASE_URL and a 32+ char JWT_SECRET
npm install
npm run dev               # http://localhost:3000

# frontend (separate terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173 (proxies /api to :3000)
```

## Tests

```bash
cd backend
npm run unit    # 35 DB-free tests: money math, schemas, JWT, gateway, HTTP validation paths
npm run smoke   # full E2E vs in-memory Mongo replica set: auth flow, atomicity,
                # the 10-parallel-transfer double-spend test, idempotency replay,
                # gateway deposits, ledger history
```

## API

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/v1/auth/signup` | — | Create user + account (atomic), returns JWT |
| POST | `/api/v1/auth/login` | — | Login, returns JWT |
| GET | `/api/v1/users/find?filter=&page=&limit=` | ✓ | Paginated prefix search |
| GET | `/api/v1/users/me` | ✓ | Current user |
| GET | `/api/v1/account/balance` | ✓ | Balance (rupees) |
| POST | `/api/v1/account/transfer` | ✓ | Atomic transfer `{targetUserId, amount, idempotencyKey?}` |
| POST | `/api/v1/account/deposit` | ✓ | Gateway top-up `{amount, idempotencyKey?}` |
| GET | `/api/v1/account/transactions` | ✓ | Paginated ledger history |
| GET | `/api/v1/health` | — | Liveness probe |

## Deployment

Deployed as a **single service**: Express serves both the built React app and the API from one origin (relative `/api/v1` paths, no CORS surface). Database is MongoDB Atlas (free tier is a replica set, required for transactions).

```bash
npm --prefix backend run seed      # create demo accounts
```

Build for production (Render Blueprint in `render.yaml`):

```bash
npm --prefix frontend install && npm --prefix frontend run build   # -> frontend/dist
npm --prefix backend start                                         # Express serves dist + API
```

Full click-by-click walkthrough (Atlas + Render + keep-alive) in `PaymentZ-Deployment-Guide.md`.

<!-- After deploying, add these two lines: -->
<!-- **Live demo:** https://your-app.onrender.com -->
<!-- **Demo login:** demo_alice / Demo@1234 -->
