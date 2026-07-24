// account.js
const express = require("express");
const { Account } = require("../db");
const router = express.Router();

// Middleware to verify JWT (you can enhance it)
const { authMiddleware } = require("../authMiddleware");

// Account home page
router.get("/", (req, res) => {
  res.send("This is the account page");
});

// Get account balance
router.get("/balance", authMiddleware, async (req, res) => {
  try {
    const account = await Account.findOne({ userId: req.userId });
    if (!account) return res.status(404).json({ message: "Account not found" });

    res.json({ balance: account.balance });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
});


// Transfer balance
router.post("/transfer", authMiddleware, async (req, res) => {
  const { targetUserId, amount } = req.body;

  try {
    const account = await Account.findOne({ userId: req.userId });
    const targetAccount = await Account.findOne({ userId: targetUserId });

    if (!account || !targetAccount) {
      return res.status(404).json({ message: "Account not found" });
    }

    if (account.balance < amount) {
      return res.status(400).json({ message: "Insufficient funds" });
    }

    account.balance -= amount;
    targetAccount.balance += amount;

    await account.save();
    await targetAccount.save();

    res.json({ message: "Transfer successful", balance: account.balance });
  } catch (error) {
    res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
});

module.exports = router;
