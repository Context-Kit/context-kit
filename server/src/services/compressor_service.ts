import { llmAdapter } from "../adapters/llm-adapter";
import { countTokens } from "../utils/tokenizer";
import logger from "../config/logger";
import { CompressionError } from "../utils/error";

export interface CompressorOptions {
  query?: string;
  maxOutputTokens?: number;
  compressionMode?: "aggressive" | "balanced" | "conservative";
  preserveCodeBlocks?: boolean;
}

const SYSTEM_PROMPTS = {
  aggressive: `You are a context compression expert. Your task is to aggressively compress text while preserving only the most critical information.

PRESERVE:
- Key facts, numbers, and dates
- Named entities (people, organizations, locations)
- Critical instructions or constraints
- Code blocks (keep them intact)
- Direct answers to queries

REMOVE:
- Repetitive content
- Filler words and phrases  
- Unnecessary elaborations
- Small talk and greetings
- Redundant examples

Output ONLY the compressed context. Be concise and direct.`,

  balanced: `You are a context compression expert. Your task is to compress text while maintaining important details and context.

PRESERVE:
- Key facts, numbers, dates, and metrics
- Named entities (people, organizations, locations)
- Important instructions and constraints
- Code blocks (keep intact with minimal formatting)
- Context necessary for understanding
- Relevant examples and explanations

REMOVE:
- Repetitive or redundant content
- Excessive filler and transitional phrases
- Tangential information
- Overly verbose explanations

Output ONLY the compressed context. Maintain clarity and coherence.`,

  conservative: `You are a context compression expert. Your task is to compress text while preserving most details and nuance.

PRESERVE:
- All facts, numbers, dates, and metrics
- Named entities and their relationships
- All instructions, constraints, and requirements
- Code blocks (keep completely intact)
- Important context and background
- Examples and explanations that aid understanding
- Subtle details that might be important

REMOVE ONLY:
- Exact repetitions
- Obvious filler words
- Redundant transitions

Output ONLY the compressed context. Err on the side of keeping information.`,
};

/**
 * Compress text using LLM-based semantic compression
 */
export async function compressor(
  text: string,
  options: CompressorOptions = {}
): Promise<string> {
  const {
    query = "",
    maxOutputTokens = 800,
    compressionMode = "balanced",
    preserveCodeBlocks = true,
  } = options;

  if (!text || text.trim().length === 0) {
    throw new CompressionError("Input text is empty");
  }

  const inputTokens = countTokens(text);
  logger.debug(
    {
      inputTokens,
      maxOutputTokens,
      compressionMode,
    },
    "Starting compression"
  );

  // Extract code blocks if preservation is needed
  const { cleanText, codeBlocks } = preserveCodeBlocks
    ? extractCodeBlocks(text)
    : { cleanText: text, codeBlocks: [] };

  try {
    const systemPrompt = SYSTEM_PROMPTS[compressionMode];
    const userPrompt = buildUserPrompt(cleanText, query, maxOutputTokens);

    const response = await llmAdapter.complete({
      systemPrompt,
      userPrompt,
      maxTokens: maxOutputTokens,
      temperature: 0.3,
    });

    let compressed = response.content.trim();

    // Reinsert code blocks
    if (preserveCodeBlocks && codeBlocks.length > 0) {
      compressed = reinsertCodeBlocks(compressed, codeBlocks);
    }

    const outputTokens = countTokens(compressed);
    const compressionRatio = Math.round((1 - outputTokens / inputTokens) * 100);

    logger.info(
      {
        inputTokens,
        outputTokens,
        compressionRatio: `${compressionRatio}%`,
        llmUsage: response.usage,
        finishReason: response.finishReason,
      },
      "Compression completed"
    );

    return compressed;
  } catch (error: any) {
    logger.error(
      {
        error: error.message,
        inputTokens,
      },
      "Compression failed, using fallback"
    );

    // Fallback to simple compression
    const fallback = await llmAdapter.fallbackCompress(cleanText, 0.5);

    if (preserveCodeBlocks && codeBlocks.length > 0) {
      return reinsertCodeBlocks(fallback, codeBlocks);
    }

    return fallback;
  }
}

/**
 * Build user prompt for compression
 */
function buildUserPrompt(
  text: string,
  query: string,
  maxTokens: number
): string {
  const parts = ["# CONTEXT TO COMPRESS", text, ""];

  if (query && query.trim().length > 0) {
    parts.push("# USER QUERY");
    parts.push(query);
    parts.push("");
    parts.push("Focus compression on information relevant to this query.");
    parts.push("");
  }

  parts.push("# COMPRESSION TASK");
  parts.push(
    `Compress the above context to approximately ${maxTokens} tokens or less.`
  );
  parts.push(
    "Preserve all critical information. Output ONLY the compressed text."
  );

  return parts.join("\n");
}

/**
 * Extract code blocks from text
 */
function extractCodeBlocks(text: string): {
  cleanText: string;
  codeBlocks: Array<{ placeholder: string; content: string }>;
} {
  const codeBlocks: Array<{ placeholder: string; content: string }> = [];
  let cleanText = text;
  let index = 0;

  // Match ```code``` blocks
  const codeBlockRegex = /```[\s\S]*?```/g;
  let match;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    const placeholder = `__CODE_BLOCK_${index}__`;
    codeBlocks.push({
      placeholder,
      content: match[0],
    });
    cleanText = cleanText.replace(match[0], placeholder);
    index++;
  }

  // Match inline code `code`
  const inlineCodeRegex = /`[^`]+`/g;
  while ((match = inlineCodeRegex.exec(cleanText)) !== null) {
    const placeholder = `__INLINE_CODE_${index}__`;
    codeBlocks.push({
      placeholder,
      content: match[0],
    });
    cleanText = cleanText.replace(match[0], placeholder);
    index++;
  }

  return { cleanText, codeBlocks };
}

/**
 * Reinsert code blocks into compressed text
 */
function reinsertCodeBlocks(
  text: string,
  codeBlocks: Array<{ placeholder: string; content: string }>
): string {
  let result = text;
  for (const block of codeBlocks) {
    result = result.replace(block.placeholder, block.content);
  }
  return result;
}

/**
 * Batch compress multiple texts
 */
export async function compressBatch(
  texts: string[],
  options: CompressorOptions = {}
): Promise<string[]> {
  const results = await Promise.all(
    texts.map((text) => compressor(text, options))
  );
  return results;
}
