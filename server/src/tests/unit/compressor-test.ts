import { compressor } from "../../services/compressor_service";

describe("compressor", () => {
  test("removes extra whitespace", async () => {
    const text = "  Hello   world \n\n ContextKit ";
    const result = await compressor(text);

    expect(result).toBe("Hello world ContextKit");
  });

  test("returns string output", async () => {
    const result = await compressor("Test");
    expect(typeof result).toBe("string");
  });
});
