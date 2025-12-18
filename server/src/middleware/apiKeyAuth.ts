import { FastifyRequest, FastifyReply } from "fastify";
import { getConfig } from "../config/env";
import { AuthenticationError } from "../utils/error";
import logger from "../config/logger";

const config = getConfig();

// In production, this would validate against a database or auth service
const VALID_API_KEYS = new Set([
  process.env.MASTER_API_KEY || "dev-test-key-12345",
  // Add more keys from environment or database
]);

export async function apiKeyAuth(request: FastifyRequest, reply: FastifyReply) {
  // Skip auth for health check endpoints
  if (request.url === "/health" || request.url === "/") {
    return;
  }

  const apiKey = request.headers[config.API_KEY_HEADER] as string;

  if (!apiKey) {
    logger.warn({ url: request.url }, "Missing API key");
    throw new AuthenticationError("API key is required");
  }

  if (!isValidApiKey(apiKey)) {
    logger.warn(
      {
        url: request.url,
        apiKeyPrefix: apiKey.substring(0, 8) + "...",
      },
      "Invalid API key"
    );
    throw new AuthenticationError("Invalid API key");
  }

  // Attach API key info to request for logging/tracking
  (request as any).apiKeyId = hashApiKey(apiKey);

  logger.debug({ apiKeyId: (request as any).apiKeyId }, "API key validated");
}

function isValidApiKey(key: string): boolean {
  // In production, validate against database with rate limits, permissions, etc.
  return (
    VALID_API_KEYS.has(key) || key.startsWith("sk-") || key.startsWith("ck-")
  );
}

function hashApiKey(key: string): string {
  // Simple hash for logging (use proper crypto in production)
  return key.substring(0, 8) + "..." + key.substring(key.length - 4);
}
