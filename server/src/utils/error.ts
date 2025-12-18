import { FastifyReply } from "fastify";
import { v4 as uuidv4 } from "uuid";
import logger from "../config/logger";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Unauthorized") {
    super(401, "AUTHENTICATION_ERROR", message);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Rate limit exceeded") {
    super(429, "RATE_LIMIT_ERROR", message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor(message = "Payload too large") {
    super(413, "PAYLOAD_TOO_LARGE", message);
  }
}

export class LLMError extends AppError {
  constructor(message: string, details?: unknown) {
    super(500, "LLM_ERROR", message, details);
  }
}

export class CompressionError extends AppError {
  constructor(message: string, details?: unknown) {
    super(500, "COMPRESSION_ERROR", message, details);
  }
}

export function errorHandler(error: Error, reply: FastifyReply) {
  const errorId = uuidv4();

  if (error instanceof AppError) {
    logger.warn(
      {
        errorId,
        code: error.code,
        statusCode: error.statusCode,
        message: error.message,
        details: error.details,
      },
      "Application Error"
    );

    return reply.status(error.statusCode).send({
      error: error.code,
      message: error.message,
      error_id: errorId,
      ...(error.details ? { details: error.details } : {}),
    });
  }

  // Unknown error
  logger.error(
    {
      errorId,
      error: error.message,
      stack: error.stack,
    },
    "Unexpected Error"
  );

  return reply.status(500).send({
    error: "INTERNAL_SERVER_ERROR",
    message: "An unexpected error occurred",
    error_id: errorId,
  });
}
