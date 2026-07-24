const express = require("express");
const rateLimit = require("express-rate-limit");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");
const { signupSchema, loginSchema } = require("../validation/schemas");
const userService = require("../services/userService");
const { toRupees } = require("../utils/money");

const router = express.Router();

// Credential endpoints are brute-force targets: throttle per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many attempts, please try again later" },
});

router.post(
  "/signup",
  authLimiter,
  validate(signupSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await userService.signup(req.validated.body);
    res.status(201).json({
      message: "Account created",
      user,
      token,
      welcomeBalance: toRupees(userService.WELCOME_BALANCE_PAISE),
    });
  })
);

router.post(
  "/login",
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await userService.login(req.validated.body);
    res.json({ message: "Login successful", user, token });
  })
);

module.exports = router;
