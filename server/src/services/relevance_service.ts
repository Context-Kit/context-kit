export function relevance(chunks: string[], query?: string): string[] {
  if (!query) return chunks.slice(0, 6);

  return chunks
    .map((c) => ({
      chunk: c,
      score: c.toLowerCase().includes(query.toLowerCase()) ? 1 : 0,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((c) => c.chunk);
}
