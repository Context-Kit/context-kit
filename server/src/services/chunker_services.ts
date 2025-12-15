export function chunker(text: string, maxChars = 3600): string[] {
  const chunks: string[] = [];
  let buffer = "";

  for (const sentence of text.split(/(?<=\.)/)) {
    if ((buffer + sentence).length > maxChars) {
      chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer += sentence;
    }
  }

  if (buffer) chunks.push(buffer.trim());
  return chunks;
}
