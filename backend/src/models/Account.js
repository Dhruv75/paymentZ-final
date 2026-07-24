const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true, // one account per user, enforced by the DB — and an index
                    // for the Account.findOne({ userId }) on every request
    },
    // Integer paise. Floats are never stored. min: 0 is the schema-level
    // last line of defense; the real guard is the conditional atomic update.
    balancePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: "Balance must be an integer number of paise",
      },
    },
  },
  {
    timestamps: true,
    // Version-checked saves: any non-atomic .save() that raced another write
    // throws a VersionError instead of silently clobbering the balance.
    optimisticConcurrency: true,
  }
);

module.exports = mongoose.model("Account", accountSchema);
