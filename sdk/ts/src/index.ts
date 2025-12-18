import { ContextKitClient } from "./client";
import { CompressRequest } from "./types";

export * from "./types";
export * from "./errors";
export { ContextKitClient } from "./client";
export { estimateTokens } from "./utils";

// Convenience default client
let defaultClient: ContextKitClient | null = null;

/**
 * Create a ContextKit client instance
 */
export function createClient(opts: {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  maxRetries?: number;
}): ContextKitClient {
  return new ContextKitClient(opts);
}

/**
 * Create and set default client
 */
export function createContextClient(opts: {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  maxRetries?: number;
}): ContextKitClient {
  defaultClient = new ContextKitClient(opts);
  return defaultClient;
}

/**
 * Compress context using default client
 */
export async function optimizeContext(
  req: CompressRequest
): Promise<import("./types").CompressResponse> {
  if (!defaultClient) {
    defaultClient = createContextClient({});
  }

  return await defaultClient.compress(req);
}

/**
 * Quick squeeze function for simple use cases
 */
export async function squeeze(opts: {
  context?: string;
  messages?: import("./types").Message[];
  query?: string;
  baseUrl?: string;
  apiKey?: string;
}): Promise<import("./types").CompressResponse> {
  const { baseUrl, apiKey, ...request } = opts;

  const client = new ContextKitClient({ baseUrl, apiKey });
  return await client.compress(request);
}
