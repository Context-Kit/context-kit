import { chunker } from "../../services/chunker_services";

describe("chunker", () => {
  test("splits text into chunks", () => {
    const text = "Sentence one. Sentence two. Sentence three";
    const chunks = chunker(text, 20);

    expect(chunks.length).toBeGreaterThan(1);
  });

  test("does not lose content", () => {
    const text = "Hello world";
    const chunks = chunker(text);

    expect(chunks.join("")).toContain("Hello world");
  });
});
