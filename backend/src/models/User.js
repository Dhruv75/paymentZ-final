const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true, // creates a unique index — also our O(log n) login lookup
      trim: true,
      lowercase: true,
      match: /^[a-z0-9_]{3,30}$/,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // never returned by queries unless explicitly requested
    },
    firstname: { type: String, required: true, trim: true, maxLength: 50 },
    lastname: { type: String, required: true, trim: true, maxLength: 50 },
  },
  {
    timestamps: true,
    toJSON: {
      // Defense in depth: even if a doc with passwordHash is serialized,
      // the hash never reaches a JSON response.
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Index support for case-insensitive prefix search in /users/find.
userSchema.index({ firstname: 1 });
userSchema.index({ lastname: 1 });

module.exports = mongoose.model("User", userSchema);
