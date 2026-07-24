const express = require("express");
const validate = require("../middleware/validate");
const asyncHandler = require("../utils/asyncHandler");
const { requireAuth } = require("../middleware/auth");
const { findUsersQuerySchema } = require("../validation/schemas");
const userService = require("../services/userService");

const router = express.Router();

// Directory search is authenticated: no anonymous user enumeration.
router.get(
  "/find",
  requireAuth,
  validate(findUsersQuerySchema, "query"),
  asyncHandler(async (req, res) => {
    const { filter, page, limit } = req.validated.query;
    const result = await userService.findUsers({
      filter,
      page,
      limit,
      excludeUserId: req.userId, // don't list the caller to themselves
    });
    res.json(result);
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await userService.getMe(req.userId);
    res.json({ user });
  })
);

module.exports = router;
