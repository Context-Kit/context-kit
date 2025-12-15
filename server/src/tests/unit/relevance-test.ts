import { relevance } from "../../services/relevance_service";

describe("relevance", () => {
  test("returns top chunks when no query is provided", () => {
    const chunks = Array.from({ length: 10 }, (_, i) => `chunks ${i}`);
    const result = relevance(chunks);

    expect(result.length).toBe(6);
  });

  test("prioritizes chunks containing query", () => {
    const chunks = [
      "This is irrelevant",
      "ContextKit is awesome",
      "Another irrelevant chunk",
    ];
    const result = relevance(chunks, "contextKit");

    expect(result[0]).toContain("ContextKit");
  });
});
