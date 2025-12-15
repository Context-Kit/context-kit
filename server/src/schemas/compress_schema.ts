export const compressSchema = {
  body: {
    type: "object",
    oneOf: [{ required: ["context"] }, { required: ["messages"] }],
    properties: {
      context: { type: "string" },
      messages: {
        type: "array",
        items: {
          type: "object",
          required: ["role", "content"],
          properties: {
            role: { type: "string" },
            content: { type: "string" },
          },
        },
      },
      query: { type: "string" },
      options: { type: "object" },
    },
  },
};
