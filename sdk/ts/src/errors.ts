export class ContextKitError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number,
    public errorId?: string
  ) {
    super(message);
    this.name = "ContextKitError";
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ContextKitError {
  constructor(message: string) {
    super(message, "VALIDATION_ERROR", 400);
    this.name = "ValidationError";
  }
}

export class AuthenticationError extends ContextKitError {
  constructor(message: string) {
    super(message, "AUTHENTICATION_ERROR", 401);
    this.name = "AuthenticationError";
  }
}

export class RateLimitError extends ContextKitError {
  constructor(message: string) {
    super(message, "RATE_LIMIT_ERROR", 429);
    this.name = "RateLimitError";
  }
}

export class ServerError extends ContextKitError {
  constructor(message: string, errorId?: string) {
    super(message, "SERVER_ERROR", 500, errorId);
    this.name = "ServerError";
  }
}

export class NetworkError extends ContextKitError {
  constructor(message: string) {
    super(message, "NETWORK_ERROR", undefined);
    this.name = "NetworkError";
  }
}

export function parseError(error: any): ContextKitError {
  if (error instanceof ContextKitError) {
    return error;
  }

  if (error.response) {
    const { status, data } = error.response;
    const message = data?.message || data?.error || "Unknown error";
    const code = data?.error || "UNKNOWN_ERROR";
    const errorId = data?.error_id;

    switch (status) {
      case 400:
        return new ValidationError(message);
      case 401:
        return new AuthenticationError(message);
      case 429:
        return new RateLimitError(message);
      case 500:
      case 502:
      case 503:
        return new ServerError(message, errorId);
      default:
        return new ContextKitError(message, code, status, errorId);
    }
  }

  if (error.request) {
    return new NetworkError("Network request failed");
  }

  return new ContextKitError(error.message || "Unknown error");
}
