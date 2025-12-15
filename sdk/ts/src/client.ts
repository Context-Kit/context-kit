import axios, { AxiosInstance } from "axios";
import { CompressRequest, CompressResponse, ErrorResponse } from "./types";

export class ContextKitClient {
  private http: AxiosInstance;

  constructor(
    opts: { baseUrl?: string; apiKey?: string; timeoutMs?: number } = {}
  ) {
    const baseURL =
      opts.baseUrl ??
      process.env.CONTEXTKIT_BASE_URL ??
      "http://localhost:3000";
    this.http = axios.create({
      baseURL: baseURL.replace(/\/+$/, ""),
      timeout: opts.timeoutMs ?? 15_000,
      headers: {
        "Content-Type": "application/json",
        ...(opts.apiKey ? { "x-api-key": opts.apiKey } : {}),
      },
    });
  }

  //Simple retry wrapper
  private async withRetry<T>(
    fn: () => Promise<T>,
    retries = 2,
    delayMs = 300
  ): Promise<T> {
    let lastErr: unknown;

    for (let i = 0; i <= retries; i++) {
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
        if (i === retries) break;
        await new Promise((r) => setTimeout(r, delayMs * (i + 1)));
      }
    }
    throw lastErr;
  }

  async compress(body: CompressRequest): Promise<CompressResponse> {
    const fn = async () => {
      const resp = await this.http.post<CompressResponse | ErrorResponse>(
        "/api/v1/compress",
        body
      );
      // if API returns 200 with error body, we handle it
      if (!("optimized_context" in resp.data)) {
        //cast to ErrorResponse
        const e = resp.data as ErrorResponse;
        const err = new Error(e.message || e.error || "ContextKit error");
        (err as any).error_id = e.error_id;
        throw err;
      }
      return resp.data as CompressResponse;
    };
    return await this.withRetry(fn, 2, 300);
  }
}
