import { createApp } from "../../app";

describe("POST /api/v1/compress", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  test("returns 401 if API key is missing", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/compress",
      payload: {
        context: "Hello world",
      },
    });

    expect(res.statusCode).toBe(401);
  });

  test("compresses raw context successfully", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/compress",
      headers: { "x-api-key": "test-key" },
      payload: {
        context: "Hello world. Hello world",
      },
    });

    const body = JSON.parse(res.body);

    expect(res.statusCode).toBe(200);
    expect(body.optimized_context).toBeDefined();
    expect(body.tokens_before).toBeGreaterThan(0);
    expect(body.tokens_after).toBeGreaterThan(0);
    expect(body.diagnostics.chunk_count).toBeGreaterThan(0);
  });

  test("compresses messages array successfully", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/compress",
      headers: { "x-api-key": "test-key" },
      payload: {
        messages: [
          { role: "system", content: "You are helpful" },
          { role: "user", content: "Explain ContextKit" },
        ],
      },
    });

    const body = JSON.parse(res.body);

    expect(res.statusCode).toBe(200);
    expect(body.optimized_context).toContain("system:");
    expect(body.optimized_context).toContain("user:");
  });
});
