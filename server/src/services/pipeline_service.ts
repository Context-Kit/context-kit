import { countTokens } from "../utils/tokenizer";
import { chunker } from "./chunker_services";
import { compressor } from "./compressor_service";
import { dedupe } from "./dedupe_service";
import { relevance } from "./relevance_service";

export async function pipelineService(input: any) {
  const text =
    input.context ??
    input.messages.map((m: any) => `${m.role}: ${m.content}`).join("\n");

  const start = Date.now();

  const tokensBefore = countTokens(text);

  const chunks = chunker(text);
  const unique = dedupe(chunks);
  const selected = relevance(unique, input.query);
  const optimized = await compressor(selected.join("\n"));

  const tokensAfter = countTokens(optimized);

  return {
    optimized_context: optimized,
    tokens_before: tokensBefore,
    tokens_after: tokensAfter,
    token_reduction_percent:
      ((tokensBefore - tokensAfter) / tokensBefore) * 100,
    diagnostics: {
      chunk_count: chunks.length,
      unique_chunks: unique.length,
      selected_chunks: selected.length,
      compression_time_ms: Date.now() - start,
    },
  };
}
