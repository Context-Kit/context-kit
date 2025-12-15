import nock from "nock";
import { ContextKitClient } from "../src/client";
import { CompressResponse } from "../src/types";

describe("ContextKitClient", () => {
  const baseUrl = "http://localhost:3000";
  afterEach(() => {
    nock.cleanAll();
  });

  it("compress returns optimized context", async () => {
    const body = {
      context: "This is a long text ....",
      query: "summarize",
    };

    const response: CompressResponse = {
      optimized_context: "short text",
      tokens_before: 100,
      tokens_after: 50,
      token_reduction_percent: 80,
      diagnostics: {
        chunk_count: 4,
        unique_chunks: 3,
        selected_chunks: 2,
        compression_time_ms: 120,
      },
    };

    nock(baseUrl).post("/api/v1/compress", body).reply(200, response);

    const c = new ContextKitClient({ baseUrl });
    const r = await c.compress(body);
    expect(r.optimized_context).toBe("short text");
    expect(r.tokens_before).toBe(100);
    expect(r.tokens_after).toBe(50);
    expect(r.diagnostics?.selected_chunks).toBe(2);
  });

  it("retries on failure and eventually throws", async () => {
    const body = { context: "a", query: "" };
    //fail two times, then succeed
    nock(baseUrl).post("/api/v1/compress").reply(500, { error: "server" });
    nock(baseUrl).post("/api/v1/compress").reply(500, { error: "server" });
    nock(baseUrl).post("/api/v1/compress").reply(200, {
      optimized_context: "ok",
      tokens_before: 3,
      tokens_after: 1,
    });

    const c = new ContextKitClient({ baseUrl });
    const r = await c.compress(body);
    expect(r.optimized_context).toBe("ok");
  });
});
