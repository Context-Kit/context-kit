import { ContextKitClient } from "./client";
import { CompressRequest } from "./types";

export * from "./types";
export { ContextKitClient } from "./client";
export { estimateTokens } from "./utils";

// convenience default client
let defaultClient: ContextKitClient | null = null;
export function createContextClient(opts: {
  baseUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
}) {
  defaultClient = new ContextKitClient(opts);
  return defaultClient;
}

export async function optimizeContext(req: CompressRequest) {
  if (!defaultClient) {
    defaultClient = createContextClient({});
  }

  return await defaultClient.compress(req);
}
