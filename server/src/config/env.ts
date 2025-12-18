import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.string().default("3000").transform(Number),

  //OpenAI Configuration
  OPENAI_API_KEY: z.string().min(1, "OPENAI_API_KEY is required"),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_MAX_TOKENS: z.string().default("800").transform(Number),
  OPENAI_TIMEOUT_MS: z.string().default("30000").transform(Number),
  OPENAI_MAX_RETRIES: z.string().default("3").transform(Number),

  // API Configuration
  API_KEY_HEADER: z.string().default("x-api-key"),
  RATE_LIMIT_WINDOW_MS: z.string().default("60000").transform(Number),
  RATE_LIMIT_MAX_REQUESTS: z.string().default("100").transform(Number),

  // Compression Configuration
  MAX_INPUT_CHARS: z.string().default("200000").transform(Number),
  DEFAULT_CHUNK_SIZE: z.string().default("3600").transform(Number),
  DEFAULT_TOP_K_CHUNKS: z.string().default("6").transform(Number),
  DEFAULT_DEDUPE_THRESHOLD: z.string().default("0.8").transform(Number),

  //Logging
  LOG_LEVEL: z.enum(["error", "warn", "info", "debug"]).default("info"),
});

export type Env = z.infer<typeof envSchema>;

let config: Env;

export function loadConfig(): Env {
  try {
    config = envSchema.parse(process.env);
    return config;
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("❌ Invalid environment variables:");
      error.issues.forEach((err) => {
        console.error(` - ${err.path.join(".")}: ${err.message}`);
      });
      process.exit(1);
    }
    throw error;
  }
}

export function getConfig(): Env {
  if (!config) {
    return loadConfig();
  }
  return config;
}
