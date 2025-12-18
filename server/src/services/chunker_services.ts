import {countTokens} from '../utils/tokenizer';
import {getConfig} from '../config/env';
import logger from '../config/logger';

const config = getConfig();

export interface ChunkerOptions {
  maxChunkTokens?: number;
  overlapTokens?: number;
  preserveCodeBlocks?: boolean;
}

/**
 * Split text into chunks while preserving semantic boundaries
 */

export function chunker(text: string, options: ChunkerOptions = {}): string[] {
  const {
    maxChunkTokens = Math.floor(config.DEFAULT_CHUNK_SIZE / 4),
    overlapTokens = 50,
    preserveCodeBlocks = true,
  } = options;

  if(!text || text.trim().length === 0){
    return [];
  }

  logger.debug({
    textLength: text.length,
    maxChunkTokens,
    preserveCodeBlocks
  }, 'Starting chunking');

  //Extract code blocks if needed
   const {cleanText, codeBlocks} = preserveCodeBlocks ? extractCodeBlocks(text) : { cleanText: text, codeBlocks: []};

   // Split into sentences
   const sentences = splitIntoSentences(cleanText);

   const chunks: string[] = [];
   let currentChunk: string[] = [];
   let currentTokens = 0;

   for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    const sentenceTokens = countTokens(sentence);

    //If single sentence exceeds max, split ity further
    if(sentenceTokens > maxChunkTokens) {
      if(currentChunk.length > 0) {
        chunks.push(currentChunk.join(' '));
        currentChunk = [];
        currentTokens = 0;
      }

      // Split long sentence bu clauses
      const parts = splitLongSentence(sentence, maxChunkTokens);
      chunks.push(...parts);
      continue;
    }

    // Check if adding this sentence exceeds limit
    if (currentTokens + sentenceTokens > maxChunkTokens && currentChunk.length > 0) {
      chunks.push(currentChunk.join(' '));

      //Add overlap from previous chunk
      const overlapSentences = getOverlapSentences(currentChunk, overlapTokens);
      currentChunk = overlapSentences;
      currentTokens = countTokens(currentChunk.join(' '))
    }

    currentChunk.push(sentence);
    currentTokens += sentenceTokens;
   }

   //Add remaining chunk
   if(currentChunk.length > 0){
    chunks.push(currentChunk.join(' '));
   }

   //Reinsert code blocks
   const finalChunks = preserveCodeBlocks && codeBlocks.length > 0 ? reinsertCodeBlocks(chunks, codeBlocks) : chunks;

   logger.debug({
    inputLength: text.length,
    chunkCount: finalChunks.length,
    avgChunkTokens: Math.round(finalChunks.reduce((sum, c) => sum + countTokens(c), 0) / finalChunks.length),
   }, 'Chunking completed');

   return finalChunks.map(c => c.trim()).filter(c => c.length > 0);
}

/**
 * Split text into sentences
 */
function splitIntoSentences(text: string): string[] {
  // Enhanced sentence splitting that handles abbreviations
  return text
    .replace(/([.!?])\s+(?=[A-Z])/g, '$1|SPLIT|')
    .split('|SPLIT|')
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

/**
 * Split a long sentence into smaller parts
 */
function splitLongSentence(sentence: string, maxTokens: number): string[] {
  // Split by clauses (commas, semicolons, dashes)
  const parts = sentence
    .split(/([,;—])\s+/)
    .reduce((acc: string[], part, i, arr) => {
      if (i % 2 === 0) {
        acc.push(part + (arr[i + 1] || ''));
      }
      return acc;
    }, [])
    .filter(p => p.trim().length > 0);

  const chunks: string[] = [];
  let current = '';

  for (const part of parts) {
    const testChunk = current + ' ' + part;
    if (countTokens(testChunk) > maxTokens && current) {
      chunks.push(current.trim());
      current = part;
    } else {
      current = testChunk;
    }
  }

  if (current.trim()) {
    chunks.push(current.trim());
  }

  return chunks.length > 0 ? chunks : [sentence];
}

/**
 * Get sentences for overlap between chunks
 */
function getOverlapSentences(sentences: string[], overlapTokens: number): string[] {
  const overlap: string[] = [];
  let tokens = 0;

  for (let i = sentences.length - 1; i >= 0; i--) {
    const sentence = sentences[i];
    const sentenceTokens = countTokens(sentence);
    
    if (tokens + sentenceTokens > overlapTokens) {
      break;
    }
    
    overlap.unshift(sentence);
    tokens += sentenceTokens;
  }

  return overlap;
}

/**
 * Extract code blocks from text
 */
function extractCodeBlocks(text: string): { 
  cleanText: string; 
  codeBlocks: Array<{ placeholder: string; content: string }> 
} {
  const codeBlocks: Array<{ placeholder: string; content: string }> = [];
  let cleanText = text;

  // Match ```code``` blocks
  const codeBlockRegex = /```[\s\S]*?```/g;
  let match;
  let index = 0;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    const placeholder = `__CODE_BLOCK_${index}__`;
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
 * Reinsert code blocks into chunks
 */
function reinsertCodeBlocks(
  chunks: string[],
  codeBlocks: Array<{ placeholder: string; content: string }>
): string[] {
  return chunks.map(chunk => {
    let result = chunk;
    for (const block of codeBlocks) {
      result = result.replace(block.placeholder, block.content);
    }
    return result;
  });
}


