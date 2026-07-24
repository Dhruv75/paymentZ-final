const jwt = require("jsonwebtoken");
const env = require("../config/env");
const AppError = require("../utils/AppError");

const JWT_ISSUER = "paymentz-api";
const JWT_AUDIENCE = "paymentz-client";

function signToken(user) {
  return jwt.sign(
    // Minimal claims: `sub` (user id) only. No PII in the token payload.
    { sub: user._id.toString() },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN, issuer: JWT_ISSUER, audience: JWT_AUDIENCE }
  );
}

function requireAuth(req, _res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(new AppError(401, "Authentication required"));
  }
  const token = header.slice("Bearer ".length).trim();
  try {
    // Verifying issuer/audience/algorithm prevents token confusion attacks
    // (e.g. accepting a token minted by a different service with the same lib).
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ["HS256"],
    });
    req.userId = payload.sub;
    next();
  } catch (err) {
    const message =
      err.name === "TokenExpiredError" ? "Session expired, please sign in again" : "Invalid token";
    next(new AppError(401, message));
  }
}

module.exports = { signToken, requireAuth };
