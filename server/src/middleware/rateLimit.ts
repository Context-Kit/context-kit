import { FastifyRequest, FastifyReply } from "fastify";
import { getConfig } from "../config/env";
import { RateLimitError } from "../utils/error";
import logger from "../config/logger";

const config = getConfig();

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

// In-memory rate limit store (use Redis in production)
const rateLimitStore = new Map<string, RateLimitEntry>();

// Cleanup old entries every minute
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}, 60000);

export async function rateLimit(request: FastifyRequest, reply: FastifyReply) {
  const apiKey = request.headers[config.API_KEY_HEADER] as string;
  const identifier = apiKey || request.ip;

  const now = Date.now();
  const windowMs = config.RATE_LIMIT_WINDOW_MS;
  const maxRequests = config.RATE_LIMIT_MAX_REQUESTS;

  let entry = rateLimitStore.get(identifier);

  if (!entry || entry.resetTime < now) {
    // Create new window
    entry = {
      count: 0,
      resetTime: now + windowMs,
    };
    rateLimitStore.set(identifier, entry);
  }

  entry.count++;

  // Set rate limit headers
  reply.header("X-RateLimit-Limit", maxRequests.toString());
  reply.header(
    "X-RateLimit-Remaining",
    Math.max(0, maxRequests - entry.count).toString()
  );
  reply.header(
    "X-RateLimit-Reset",
    Math.floor(entry.resetTime / 1000).toString()
  );

  if (entry.count > maxRequests) {
    logger.warn(
      {
        identifier: identifier.substring(0, 10) + "...",
        count: entry.count,
        limit: maxRequests,
      },
      "Rate limit exceeded"
    );

    throw new RateLimitError(
      `Rate limit exceeded. Max ${maxRequests} requests per ${windowMs / 1000}s`
    );
  }

  logger.debug(
    {
      identifier: identifier.substring(0, 10) + "...",
      count: entry.count,
      remaining: maxRequests - entry.count,
    },
    "Rate limit check passed"
  );
}
