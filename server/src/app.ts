import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import compressRoute from "./routes/compress_route";
import { apiKeyAuth } from "./middleware/apiKeyAuth";
import { getConfig } from "./config/env";
import logger from "./config/logger";

const config = getConfig();

export async function createApp() {
  const app = Fastify({
    logger:
      config.NODE_ENV === "development"
        ? {
            transport: {
              target: "pino-pretty",
              options: {
                colorize: true,
                translateTime: "HH:MM:ss Z",
                ignore: "pid,hostname",
              },
            },
          }
        : true,
    requestIdHeader: "x-request-id",
    requestIdLogLabel: "requestId",
    disableRequestLogging: false,
    bodyLimit: 10 * 1024 * 1024, // 10MB
  });

  // Security headers
  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  // CORS
  await app.register(cors, {
    origin:
      config.NODE_ENV === "production" ? ["https://yourdomain.com"] : true,
    credentials: true,
  });

  // Global error handler
  app.setErrorHandler(
    (error: Error & { statusCode?: number }, request, reply) => {
      logger.error(
        {
          error: error.message,
          stack: error.stack,
          url: request.url,
          method: request.method,
        },
        "Unhandled error"
      );

      reply.status(error.statusCode || 500).send({
        error: "INTERNAL_SERVER_ERROR",
        message:
          config.NODE_ENV === "development"
            ? error.message
            : "An unexpected error occurred",
      });
    }
  );

  // Health check
  app.get("/health", async () => {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: config.NODE_ENV,
    };
  });

  // Root endpoint
  app.get("/", async () => {
    return {
      name: "ContextKit API",
      version: "1.0.0",
      description: "Context compression API for LLMs",
      endpoints: {
        health: "GET /health",
        compress: "POST /api/v1/compress",
      },
    };
  });

  // API key authentication (applied globally except health checks)
  app.addHook("preHandler", apiKeyAuth);

  // Register routes
  await app.register(compressRoute);

  // Not found handler
  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: "NOT_FOUND",
      message: `Route ${request.method}:${request.url} not found`,
    });
  });

  return app;
}
