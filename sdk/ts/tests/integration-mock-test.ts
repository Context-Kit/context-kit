import nock from "nock";
import { createContextClient, optimizeContext } from "../src/index";

describe("Integration with mock server", () => {
  const baseUrl = "http://localhost:3000";
  beforeEach(() => {
    createContextClient({ baseUrl, apiKey: "test-key" });
  });
  afterEach(() => nock.cleanAll());

  it("optimizeContext returns optimized context", async () => {
    nock(baseUrl).post("/api/v1/compress").reply(200, {
      optimized_context: "ok",
      tokens_before: 10,
      tokens_after: 3,
    });

    const res = await optimizeContext({
      context: "long text",
      query: "summarize",
    });
    expect(res.tokens_after).toBe(3);
  });
});
