const express = require("express");
const { authMiddleware } = require("../authMiddleware");
const router = express.Router();

// Protected Route
router.get("/", authMiddleware, (req, res) => {
  // Log the username from the decoded token
  console.log("Authenticated user:", req.username);

  // Send a JSON response
  res.json({
    message: "Hello from Protected route home page",
    user: req.username,
  });
});

module.exports = router;
