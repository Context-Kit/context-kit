import { createApp } from "./app";
import { loadConfig } from "./config/env";
import logger from "./config/logger";

async function start() {
  try {
    // Load and validate configuration
    const config = loadConfig();

    logger.info(
      {
        env: config.NODE_ENV,
        port: config.PORT,
        model: config.OPENAI_MODEL,
      },
      "Starting ContextKit server"
    );

    // Create and start app
    const app = await createApp();

    await app.listen({
      port: config.PORT,
      host: "0.0.0.0",
    });

    logger.info(`🚀 ContextKit server running on port ${config.PORT}`);

    // Graceful shutdown
    const signals: NodeJS.Signals[] = ["SIGINT", "SIGTERM"];

    signals.forEach((signal) => {
      process.on(signal, async () => {
        logger.info(`${signal} received, shutting down gracefully`);

        try {
          await app.close();
          logger.info("Server closed successfully");
          process.exit(0);
        } catch (error) {
          logger.error({ error }, "Error during shutdown");
          process.exit(1);
        }
      });
    });
  } catch (error) {
    logger.error({ error }, "Failed to start server");
    process.exit(1);
  }
}

start();
