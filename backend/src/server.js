const env = require("./config/env");
const logger = require("./utils/logger");
const app = require("./app");
const { connectDB, disconnectDB } = require("./config/db");

async function main() {
  // DB first, then listen: the server never accepts traffic it can't serve.
  await connectDB();

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "PaymentZ API listening");
  });

  // Graceful shutdown: stop accepting connections, drain in-flight requests,
  // close the DB pool. Prevents dropped requests on deploys.
  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down gracefully");
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref(); // hard exit safety net
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "Unhandled promise rejection");
    process.exit(1);
  });
}

main().catch((err) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});
