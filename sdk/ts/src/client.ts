import axios, { AxiosInstance, AxiosError } from "axios";
import { CompressRequest, CompressResponse } from "./types";
import { parseError, ContextKitError } from "./errors";

export class ContextKitClient {
  private http: AxiosInstance;
  private maxRetries: number;

  constructor(
    opts: {
      baseUrl?: string;
      apiKey?: string;
      timeoutMs?: number;
      maxRetries?: number;
    } = {}
  ) {
    const baseURL =
      opts.baseUrl ??
      process.env.CONTEXTKIT_BASE_URL ??
      "http://localhost:3000";

    this.maxRetries = opts.maxRetries ?? 2;

    this.http = axios.create({
      baseURL: baseURL.replace(/\/+$/, ""),
      timeout: opts.timeoutMs ?? 30_000,
      headers: {
        "Content-Type": "application/json",
        ...(opts.apiKey ? { "x-api-key": opts.apiKey } : {}),
      },
    });

    // Response interceptor for error handling
    this.http.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        throw parseError(error);
      }
    );
  }

  /**
   * Simple retry wrapper with exponential backoff
   */
  private async withRetry<T>(
    fn: () => Promise<T>,
    retries = this.maxRetries,
    baseDelayMs = 500
  ): Promise<T> {
    let lastError: ContextKitError | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError =
          error instanceof ContextKitError
            ? error
            : new ContextKitError("Unknown error occurred");

        // Don't retry on client errors (4xx except 429)
        if (
          lastError.statusCode &&
          lastError.statusCode >= 400 &&
          lastError.statusCode < 500 &&
          lastError.statusCode !== 429
        ) {
          throw lastError;
        }

        // Last attempt, throw error
        if (attempt === retries) {
          break;
        }

        // Exponential backoff: 500ms, 1s, 2s...
        const delayMs = Math.min(baseDelayMs * Math.pow(2, attempt), 5000);
        await this.delay(delayMs);
      }
    }

    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Compress context using ContextKit API
   */
  async compress(request: CompressRequest): Promise<CompressResponse> {
    // Validate request
    if (!request.context && !request.messages) {
      throw new ContextKitError(
        "Either context or messages must be provided",
        "VALIDATION_ERROR",
        400
      );
    }

    const fn = async () => {
      const response = await this.http.post<CompressResponse>(
        "/api/v1/compress",
        request
      );
      return response.data;
    };

    return await this.withRetry(fn);
  }

  /**
   * Health check
   */
  async health(): Promise<{ status: string; timestamp: string }> {
    const response = await this.http.get("/health");
    return response.data;
  }
}
