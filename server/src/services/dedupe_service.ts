import { isDuplicate } from '../utils/similarity';
import { getConfig } from '../config/env';
import logger from '../config/logger';

const config = getConfig();

export interface DedupeOptions {
  threshold?: number;
  keepFirst?: boolean;
}

/**
 * Remove duplicate or highly similar chunks
 */
export function dedupe(
  chunks: string[],
  options: DedupeOptions = {}
): string[] {
  const {
    threshold = config.DEFAULT_DEDUPE_THRESHOLD,
    keepFirst = true,
  } = options;

  if (chunks.length === 0) {
    return [];
  }

  logger.debug({
    inputChunks: chunks.length,
    threshold,
  }, 'Starting deduplication');

  const unique: string[] = [];
  const duplicateIndices = new Set<number>();

  // Compare each chunk with all previous unique chunks
  for (let i = 0; i < chunks.length; i++) {
    if (duplicateIndices.has(i)) {
      continue;
    }

    const chunk = chunks[i];
    let isDup = false;

    for (const uniqueChunk of unique) {
      if (isDuplicate(chunk, uniqueChunk, threshold)) {
        isDup = true;
        logger.debug({
          chunkIndex: i,
          duplicateOf: unique.indexOf(uniqueChunk),
        }, 'Duplicate chunk found');
        break;
      }
    }

    if (!isDup) {
      unique.push(chunk);
    } else {
      duplicateIndices.add(i);
    }
  }

  const reductionPercent = Math.round(
    ((chunks.length - unique.length) / chunks.length) * 100
  );

  logger.debug({
    inputChunks: chunks.length,
    uniqueChunks: unique.length,
    duplicatesRemoved: chunks.length - unique.length,
    reductionPercent,
  }, 'Deduplication completed');

  return unique;
}

/**
 * Fast exact duplicate removal (for pre-filtering)
 */
export function dedupeExact(chunks: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];

  for (const chunk of chunks) {
    const normalized = chunk.trim().toLowerCase();
    if (!seen.has(normalized)) {
      seen.add(normalized);
      unique.push(chunk);
    }
  }

  return unique;
}

/**
 * Remove duplicates with a two-pass approach:
 * 1. Fast exact matching
 * 2. Semantic similarity matching
 */
export function dedupeTwoPass(
  chunks: string[],
  options: DedupeOptions = {}
): string[] {
  // First pass: exact duplicates
  const afterExact = dedupeExact(chunks);
  
  logger.debug({
    inputChunks: chunks.length,
    afterExactMatch: afterExact.length,
    exactDuplicatesRemoved: chunks.length - afterExact.length,
  }, 'First pass (exact) completed');

  // Second pass: semantic duplicates
  const afterSemantic = dedupe(afterExact, options);

  return afterSemantic;
}