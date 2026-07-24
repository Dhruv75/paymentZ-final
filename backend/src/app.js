const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const pinoHttp = require("pino-http");
const crypto = require("crypto");

const env = require("./config/env");
const logger = require("./utils/logger");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const accountRoutes = require("./routes/accountRoutes");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");

const app = express();

app.set("trust proxy", 1); // correct client IPs for rate limiting behind a proxy

// In production we serve the React bundle from this same origin, so the
// frontend and API share a domain. helmet's default Content-Security-Policy
// is strict enough to block the built app's assets; we disable just CSP here
// for a frictionless demo while keeping every other security header (HSTS,
// nosniff, frameguard, ...). A stricter deploy would define an explicit CSP.
app.use(helmet({ contentSecurityPolicy: false }));

// CORS only matters when the frontend is served from a DIFFERENT origin.
// When Express serves the bundle itself, requests are same-origin and CORS
// is never triggered — but we keep an explicit allowlist for that scenario.
app.use(cors({ origin: env.CORS_ORIGIN.split(","), credentials: true }));

app.use(express.json({ limit: "16kb" })); // payment payloads are tiny; cap them

// Structured request logging with a correlation id on every request.
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => req.headers["x-request-id"] || crypto.randomUUID(),
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  })
);

// ---- API ----
// Versioned API surface: breaking changes ship as /api/v2 without breaking clients.
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/account", accountRoutes);

app.get("/api/v1/health", (_req, res) =>
  res.json({ status: "ok", uptime: process.uptime() })
);

// Unknown /api routes get a clean JSON 404 (never fall through to the SPA).
app.use("/api", notFoundHandler);

// ---- Static frontend (production) ----
// Serve the built React app from the same origin. This is why the axios
// client can use a relative "/api/v1" baseURL with no env var: in dev the
// Vite proxy forwards it, in prod it's literally the same server.
const clientDist = path.resolve(__dirname, "../../frontend/dist");

if (fs.existsSync(path.join(clientDist, "index.html"))) {
  // Hashed asset filenames are immutable -> cache hard; index.html must not
  // be cached so new deploys are picked up immediately.
  app.use(
    express.static(clientDist, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith("index.html")) {
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    })
  );

  // SPA fallback: any non-API GET returns index.html so client-side routing
  // (/, /history, /send/:id) works on direct navigation and refresh.
  app.get("*", (_req, res) => {
    // index.html must never be cached, or clients keep loading an old bundle
    // after a deploy (the hashed asset it points to would 404).
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(path.join(clientDist, "index.html"));
  });
  logger.info({ clientDist }, "Serving built frontend");
} else {
  // No build present (e.g. API-only dev): 404 everything else as JSON.
  app.use(notFoundHandler);
}

app.use(errorHandler);

module.exports = app;
