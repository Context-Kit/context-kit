import OpenAI from "openai";
import { getConfig } from "../config/env";
import logger from "../config/logger";
import { LLMError } from "../utils/error";

const config = getConfig();

export interface LLMRequest {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}

export interface LLMResponse {
  content: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason: string;
}

class LLMAdapter {
  private client: OpenAI;
  private model: string;
  private maxRetries: number;

  constructor() {
    this.client = new OpenAI({
      apiKey: config.OPENAI_API_KEY,
      timeout: config.OPENAI_TIMEOUT_MS,
      maxRetries: 0, // We handle retries manually
    });
    this.model = config.OPENAI_MODEL;
    this.maxRetries = config.OPENAI_MAX_RETRIES;
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const { systemPrompt, userPrompt, maxTokens, temperature = 0.3 } = request;

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const startTime = Date.now();

        logger.debug(
          {
            attempt,
            model: this.model,
            maxTokens: maxTokens ?? config.OPENAI_MAX_TOKENS,
          },
          "LLM request initiated"
        );

        const response = await this.client.chat.completions.create({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: maxTokens ?? config.OPENAI_MAX_TOKENS,
          temperature,
        });

        const duration = Date.now() - startTime;
        const content = response.choices[0]?.message?.content ?? "";

        logger.info(
          {
            duration,
            usage: response.usage,
            finishReason: response.choices[0]?.finish_reason,
          },
          "LLM request completed"
        );

        return {
          content,
          usage: {
            promptTokens: response.usage?.prompt_tokens ?? 0,
            completionTokens: response.usage?.completion_tokens ?? 0,
            totalTokens: response.usage?.total_tokens ?? 0,
          },
          finishReason: response.choices[0]?.finish_reason ?? "unknown",
        };
      } catch (error: any) {
        lastError = error;

        const isRetryable = this.isRetryableError(error);

        logger.warn(
          {
            attempt,
            error: error.message,
            statusCode: error.status,
            isRetryable,
          },
          "LLM request failed"
        );

        if (!isRetryable || attempt === this.maxRetries) {
          break;
        }

        // Exponential backoff: 1s, 2s, 4s, 8s...
        const delayMs = Math.min(1000 * Math.pow(2, attempt), 10000);
        await this.delay(delayMs);
      }
    }

    throw new LLMError("Failed to complete LLM request after retries", {
      originalError: lastError?.message,
    });
  }

  private isRetryableError(error: any): boolean {
    // Retry on rate limits, timeouts, and 5xx errors
    const status = error.status || error.statusCode;
    return status === 429 || status === 408 || (status >= 500 && status < 600);
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Fallback compression using simple text manipulation
  async fallbackCompress(text: string, targetRatio = 0.5): Promise<string> {
    logger.warn("Using fallback compression method");

    // Simple heuristic: keep first and last sentences, remove middle filler
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);

    if (sentences.length <= 3) {
      return text.replace(/\s+/g, " ").trim();
    }

    const keepCount = Math.max(2, Math.floor(sentences.length * targetRatio));
    const firstHalf = Math.ceil(keepCount / 2);
    const secondHalf = keepCount - firstHalf;

    const kept = [
      ...sentences.slice(0, firstHalf),
      ...sentences.slice(-secondHalf),
    ];

    return kept.join(" ").replace(/\s+/g, " ").trim();
  }
}

export const llmAdapter = new LLMAdapter();
