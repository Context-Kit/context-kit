export async function compressor(text: string): Promise<string> {
  return text.replace(/\s+/g, " ").trim();
}
