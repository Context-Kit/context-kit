import { getConfig } from "../config/env";
import logger from "../config/logger";

const config = getConfig();

export interface RelevanceOptions {
  topK?: number;
  query?: string;
  boostRecent?: boolean;
}

interface ScoredChunk {
  chunk: string;
  score: number;
  index: number;
}

/**
 * Select most relevant chunks based on query
 */
export function relevance(
  chunks: string[],
  options: RelevanceOptions = {}
): string[] {
  const {
    topK = config.DEFAULT_TOP_K_CHUNKS,
    query = "",
    boostRecent = true,
  } = options;

  if (chunks.length === 0) {
    return [];
  }

  if (chunks.length <= topK) {
    logger.debug("Chunks count <= topK, returning all chunks");
    return chunks;
  }

  logger.debug(
    {
      inputChunks: chunks.length,
      topK,
      hasQuery: query.length > 0,
    },
    "Starting relevance selection"
  );

  //If no query, use positional scoring
  if (!query || query.trim().length === 0) {
    return selectByPosition(chunks, topK, boostRecent);
  }

  // Score each chunk based on query relevance
  const scored = chunks.map((chunk, index) => ({
    chunk,
    score: calculateRelevanceScore(
      chunk,
      query,
      index,
      chunks.length,
      boostRecent
    ),
    index,
  }));

  // Sort by score descending and select top K
  scored.sort((a, b) => b.score - a.score);

  const selected = scored.slice(0, topK);

  // Re-sort by original index to maintain order
  selected.sort((a, b) => a.index - b.index);

  logger.debug(
    {
      selectedChunks: selected.length,
      scores: selected.map((s) => ({
        index: s.index,
        score: Math.round(s.score * 100) / 100,
      })),
    },
    "Relevance selection completed"
  );

  return selected.map((s) => s.chunk);
}

/**
 * Calculate relevance score for a chunk
 */

function calculateRelevanceScore(
  chunk: string,
  query: string,
  index: number,
  totalChunks: number,
  boostRecent: boolean
): number {
  const chunkLower = chunk.toLowerCase();
  const queryTokens = tokenize(query);

  let score = 0;

  // 1. Exact phrase matching (highest weight)
  if (chunkLower.includes(query.toLowerCase())) {
    score += 10;
  }

  // 2. Keyword overlap scoring
  const chunkTokens = tokenize(chunk);
  const chunkTokenSet = new Set(chunkTokens);

  let matchedTokens = 0;
  for (const queryToken of queryTokens) {
    if (chunkTokenSet.has(queryToken)) {
      matchedTokens++;
    }
  }

  const overlapRatio = matchedTokens / queryTokens.length;
  score += overlapRatio * 5;

  // 3. Term frequency scoring
  const termFrequency = queryTokens.reduce((count, token) => {
    return count + chunkTokens.filter((t) => t === token).length;
  }, 0);

  score += Math.min(termFrequency * 0.5, 3);

  //4. Position-based scoring (boost first and last chunks)
  const positionScore = calculatePositionScore(index, totalChunks, boostRecent);
  score += positionScore;

  //5. Length normalization (prefer chunks with moderate length)
  const lengthScore = calculateLengthScore(chunk);
  score += lengthScore;

  return score;
}

/**
 * Calculate position-based score
 */
function calculatePositionScore(
  index: number,
  total: number,
  boostRecent: boolean
): number {
  // Boost first few chunks (important context)
  if (index < 2) {
    return 2;
  }

  // Boost recent chunks if enabled
  if (boostRecent && index >= total - 2) {
    return 2;
  }

  // Middle chunks get neutral score
  return 0;
}

/**
 * Calculate length-based score
 */
function calculateLengthScore(chunk: string): number {
  const length = chunk.length;

  // Prefer chunks between 200-800 characters
  if (length < 100) {
    return -1; // Too short, might lack context
  }

  if (length > 1000) {
    return -0.5; // Too long, might be less focused
  }

  return 1; // Good length
}

/**
 * Select chunks by position (when no query provided)
 */
function selectByPosition(
  chunks: string[],
  topK: number,
  boostRecent: boolean
): string[] {
  if (!boostRecent) {
    return chunks.slice(0, topK);
  }

  // Take from beginning and end
  const fromStart = Math.ceil(topK * 0.6);
  const fromEnd = topK - fromStart;

  const selected = [...chunks.slice(0, fromStart), ...chunks.slice(-fromEnd)];

  return selected;
}

/**
 * Tokenize text into words
 */
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

/**
 * Extract key phrases from query for better matching
 */
export function extractKeyPhrases(query: string): string[] {
  // Simple key phrase extraction (can be enhanced with NLP)
  const phrases: string[] = [];

  // Extract quoted phrases
  const quotedMatches = query.match(/"([^"]+)"/g);
  if (quotedMatches) {
    phrases.push(...quotedMatches.map((m) => m.replace(/"/g, "")));
  }

  // Extract capitalized sequences (likely important terms)
  const capitalizedMatches = query.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b/g);
  if (capitalizedMatches) {
    phrases.push(...capitalizedMatches);
  }

  return phrases;
}
