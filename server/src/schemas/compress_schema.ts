export const compressSchema = {
  body: {
    type: "object",
    oneOf: [{ required: ["context"] }, { required: ["messages"] }],
    properties: {
      context: {
        type: "string",
        minLength: 1,
        maxLength: 500000,
        description: "Raw text context to compress",
      },
      messages: {
        type: "array",
        minItems: 1,
        items: {
          type: "object",
          required: ["role", "content"],
          properties: {
            role: {
              type: "string",
              enum: ["system", "user", "assistant", "tool"],
            },
            content: {
              type: "string",
              minLength: 1,
            },
          },
        },
        description: "Message array in chat format",
      },
      query: {
        type: "string",
        maxLength: 1000,
        description: "Optional query to guide relevance selection",
      },
      options: {
        type: "object",
        additionalProperties: false,
        properties: {
          max_output_tokens: {
            type: "integer",
            minimum: 100,
            maximum: 4000,
            default: 800,
          },
          compression_mode: {
            type: "string",
            enum: ["aggressive", "balanced", "conservative"],
            default: "balanced",
          },
          top_k_chunks: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            default: 6,
          },
          dedupe_threshold: {
            type: "number",
            minimum: 0.5,
            maximum: 1.0,
            default: 0.8,
          },
          preserve_roles: {
            type: "boolean",
            default: true,
          },
          return_diagnostics: {
            type: "boolean",
            default: true,
          },
        },
      },
    },
  },
  response: {
    200: {
      type: "object",
      required: ["optimized_context", "tokens_before", "tokens_after"],
      properties: {
        optimized_context: { type: "string" },
        tokens_before: { type: "integer" },
        tokens_after: { type: "integer" },
        token_reduction_percent: { type: "number" },
        diagnostics: {
          type: "object",
          properties: {
            chunk_count: { type: "integer" },
            unique_chunks: { type: "integer" },
            selected_chunks: { type: "integer" },
            compression_time_ms: { type: "number" },
            fallback_used: { type: "boolean" },
          },
        },
      },
    },
    400: {
      type: "object",
      properties: {
        error: { type: "string" },
        message: { type: "string" },
        error_id: { type: "string" },
      },
    },
  },
};
