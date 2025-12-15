import { pipelineService } from "../../services/pipeline_service";

describe("pipelineService", () => {
  test("processes raw context input", async () => {
    const result = await pipelineService({
      context: "Hello world. Hello world.",
    });

    expect(result.optimized_context).toBeDefined();
    expect(result.tokens_before).toBeGreaterThan(0);
    expect(result.tokens_after).toBeGreaterThan(0);
    expect(result.diagnostics.chunk_count).toBeGreaterThan(0);
  });

  test("processes messages input", async () => {
    const result = await pipelineService({
      messages: [
        { role: "user", content: "What is ContextKit?" },
        { role: "assistant", content: "It compresses context." },
      ],
    });

    expect(result.optimized_context).toContain("user:");
    expect(result.optimized_context).toContain("assistant:");
  });

  test("reduces or maintains token count", async () => {
    const result = await pipelineService({
      context: "Hello    world",
    });

    expect(result.tokens_after).toBeLessThanOrEqual(result.tokens_before);
  });
});
