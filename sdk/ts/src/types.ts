export type Role = "system" | "user" | "assistant" | "tool";

export interface Message {
  role: Role;
  content: string;
}

export interface CompressOptions {
  max_output_tokens?: number;
  compression_mode?: "aggressive" | "balanced" | "conservative";
  top_k_chunks?: number;
  dedupe_threshold?: number;
  preserve_roles?: boolean;
  return_diagnostics?: boolean;
}

export interface CompressRequest {
  context?: string;
  messages?: Message[];
  query?: string;
  options?: CompressOptions;
}

export interface Diagnostics {
  chunk_count?: number;
  unique_chunks?: number;
  selected_chunks?: number;
  compression_time_ms?: number;
  fallback_used?: boolean;
}

export interface CompressResponse {
  optimized_context?: string;
  tokens_before: number;
  tokens_after: number;
  token_reduction_percent?: number;
  diagnostics?: Diagnostics;
}

export interface ErrorResponse {
  error?: string;
  message?: string;
  error_id?: string;
}
