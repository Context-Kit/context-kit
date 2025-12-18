/**
 * Calculate cosine similarity between two texts using TF-IDF vectors
 */

export function cosineSimilarity(text1: string, text2: string): number {
  const tokens1 = tokenize(text1);
  const tokens2 = tokenize(text2);

  if (tokens1.length === 0 || tokens2.length === 0) return 0;

  // Build vocabulary
  const vocab = new Set([...tokens1, ...tokens2]);

  // Calculate term frequencies
  const tf1 = calculateTF(tokens1, vocab);
  const tf2 = calculateTF(tokens2, vocab);

  // Calculate cosine similarity
  let dotProduct = 0;
  let magnitude1 = 0;
  let magnitude2 = 0;

  for (const term of vocab) {
    const v1 = tf1.get(term) ?? 0;
    const v2 = tf2.get(term) ?? 0;

    dotProduct += v1 * v2;
    magnitude1 += v1 * v1;
    magnitude2 += v2 * v2;
  }

  if (magnitude1 === 0 || magnitude2 === 0) return 0;

  return dotProduct / (Math.sqrt(magnitude1) * Math.sqrt(magnitude2));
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
 * Calculate term frequency for each term in vocabulary
 */
function calculateTF(
  tokens: string[],
  vocab: Set<string>
): Map<string, number> {
  const tf = new Map<string, number>();
  const total = tokens.length;

  for (const term of vocab) {
    const count = tokens.filter((t) => t === term).length;
    tf.set(term, count / total);
  }

  return tf;
}

/**
 * Calculate Jaccard similarity (for quick approximate comparisons)
 */
export function jaccardSimilarity(text1: string, text2: string): number {
  const tokens1 = new Set(tokenize(text1));
  const tokens2 = new Set(tokenize(text2));

  if (tokens1.size === 0 && tokens2.size === 0) {
    return 1;
  }

  const intersection = new Set([...tokens1].filter((t) => tokens2.has(t)));
  const union = new Set([...tokens1, ...tokens2]);

  return intersection.size / union.size;
}

/**
 * Fast hash-based similarity (for deduplication)
 */
export function fuzzyHash(text: string): string {
  const tokens = tokenize(text).sort();
  const sample = tokens.slice(0, Math.min(20, tokens.length)).join("|");
  return sample;
}

/**
 * Check if two texts are approximately duplicate
 */
export function isDuplicate(
  text1: string,
  text2: string,
  threshold = 0.8
): boolean {
  // Quick length check
  const len1 = text1.length;
  const len2 = text2.length;
  const lengthRatio = Math.min(len1, len2) / Math.max(len1, len2);

  if (lengthRatio < 0.7) {
    return false; // Too different in length
  }

  // Hash-based quick check
  const hash1 = fuzzyHash(text1);
  const hash2 = fuzzyHash(text2);

  if (hash1 === hash2) {
    return true;
  }

  // Full similarity check
  const similarity = cosineSimilarity(text1, text2);
  return similarity >= threshold;
}
