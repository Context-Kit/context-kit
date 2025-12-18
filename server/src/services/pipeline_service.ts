import { chunker } from "./chunker_services";
import { dedupeTwoPass } from "./dedupe_service";
import { relevance } from "./relevance_service";
import { compressor } from "./compressor_service";
import { countTokens } from "../utils/tokenizer";
import { getConfig } from "../config/env";
import logger from "../config/logger";
import { PayloadTooLargeError, ValidationError } from "../utils/error";

const config = getConfig();

export interface PipelineInput {
  context?: string;
  messages?: Array<{ role: string; content: string }>;
  query?: string;
  options?: {
    max_output_tokens?: number;
    compression_mode?: "aggressive" | "balanced" | "conservative";
    top_k_chunks?: number;
    dedupe_threshold?: number;
    preserve_roles?: boolean;
    return_diagnostics?: boolean;
  };
}

export interface PipelineOutput {
  optimized_context: string;
  tokens_before: number;
  tokens_after: number;
  token_reduction_percent: number;
  diagnostics?: {
    chunk_count: number;
    unique_chunks: number;
    selected_chunks: number;
    compression_time_ms: number;
    fallback_used: boolean;
  };
}

/**
 * Main compression pipeline
 */
export async function pipelineService(
  input: PipelineInput
): Promise<PipelineOutput> {
  const startTime = Date.now();

  // Extract and validate input
  const { text, query, options } = extractInput(input);

  // Validate input size
  if (text.length > config.MAX_INPUT_CHARS) {
    throw new PayloadTooLargeError(
      `Input exceeds maximum size of ${config.MAX_INPUT_CHARS} characters`
    );
  }

  const tokensBefore = countTokens(text);
  logger.info({ tokensBefore, query: !!query }, "Pipeline started");

  try {
    // Step 1: Chunking
    const chunks = chunker(text, {
      maxChunkTokens: 900,
      overlapTokens: 50,
      preserveCodeBlocks: true,
    });

    logger.debug({ chunkCount: chunks.length }, "Chunking completed");

    // Step 2: Deduplication (two-pass)
    const unique = dedupeTwoPass(chunks, {
      threshold: options.dedupe_threshold ?? config.DEFAULT_DEDUPE_THRESHOLD,
    });

    logger.debug(
      {
        uniqueChunks: unique.length,
        duplicatesRemoved: chunks.length - unique.length,
      },
      "Deduplication completed"
    );

    // Step 3: Relevance Selection
    const selected = relevance(unique, {
      topK: options.top_k_chunks ?? config.DEFAULT_TOP_K_CHUNKS,
      query,
      boostRecent: true,
    });

    logger.debug(
      { selectedChunks: selected.length },
      "Relevance selection completed"
    );

    // Step 4: Join selected chunks
    const joined = selected.join("\n\n---\n\n");

    // Step 5: LLM-based Compression
    const compressed = await compressor(joined, {
      query,
      maxOutputTokens: options.max_output_tokens ?? config.OPENAI_MAX_TOKENS,
      compressionMode: options.compression_mode ?? "balanced",
      preserveCodeBlocks: true,
    });

    const tokensAfter = countTokens(compressed);
    const tokenReductionPercent = Math.round(
      ((tokensBefore - tokensAfter) / tokensBefore) * 100
    );

    const compressionTimeMs = Date.now() - startTime;

    const result: PipelineOutput = {
      optimized_context: compressed,
      tokens_before: tokensBefore,
      tokens_after: tokensAfter,
      token_reduction_percent: tokenReductionPercent,
    };

    if (options.return_diagnostics !== false) {
      result.diagnostics = {
        chunk_count: chunks.length,
        unique_chunks: unique.length,
        selected_chunks: selected.length,
        compression_time_ms: compressionTimeMs,
        fallback_used: false,
      };
    }

    logger.info(
      {
        tokensBefore,
        tokensAfter,
        tokenReductionPercent: `${tokenReductionPercent}%`,
        compressionTimeMs,
      },
      "Pipeline completed successfully"
    );

    return result;
  } catch (error: any) {
    logger.error(
      {
        error: error.message,
        stack: error.stack,
        tokensBefore,
      },
      "Pipeline failed"
    );

    throw error;
  }
}

/**
 * Extract and normalize input
 */
function extractInput(input: PipelineInput): {
  text: string;
  query: string;
  options: NonNullable<PipelineInput["options"]>;
} {
  // Extract text from context or messages
  let text: string;

  if (input.context) {
    text = input.context;
  } else if (input.messages && input.messages.length > 0) {
    // Convert messages to text format
    text = input.messages
      .map((msg) => {
        const role = msg.role || "unknown";
        const content = msg.content || "";
        return input.options?.preserve_roles !== false
          ? `[${role.toUpperCase()}]: ${content}`
          : content;
      })
      .join("\n\n");
  } else {
    throw new ValidationError("Either context or messages must be provided");
  }

  const query = input.query?.trim() || "";
  const options = input.options || {};

  return { text, query, options };
}

/**
 * Simple compression (no LLM) - for testing or fallback
 */
export async function pipelineServiceSimple(
  input: PipelineInput
): Promise<PipelineOutput> {
  const { text } = extractInput(input);

  const tokensBefore = countTokens(text);

  // Simple whitespace compression
  const compressed = text.replace(/\s+/g, " ").trim();

  const tokensAfter = countTokens(compressed);
  const tokenReductionPercent = Math.round(
    ((tokensBefore - tokensAfter) / tokensBefore) * 100
  );

  return {
    optimized_context: compressed,
    tokens_before: tokensBefore,
    tokens_after: tokensAfter,
    token_reduction_percent: tokenReductionPercent,
  };
}
