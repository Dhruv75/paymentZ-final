const mongoose = require("mongoose");
const env = require("./env");
const logger = require("../utils/logger");

async function connectDB() {
  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  mongoose.connection.on("reconnected", () => logger.info("MongoDB reconnected"));

  await mongoose.connect(env.DATABASE_URL, {
    serverSelectionTimeoutMS: 10000,
  });
  logger.info("MongoDB connected");
}

async function disconnectDB() {
  await mongoose.disconnect();
  logger.info("MongoDB connection closed");
}

module.exports = { connectDB, disconnectDB };
