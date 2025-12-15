import { dedupe } from "../../services/dedupe_service";

describe("dedupe", () => {
  test("removes duplicate chunks", () => {
    const chunks = ["A", "B", "A", "C"];
    const result = dedupe(chunks);

    expect(result).toEqual(["A", "B", "C"]);
  });

  test("preserves order", () => {
    const chunks = ["X", "Y", "X"];
    const result = dedupe(chunks);

    expect(result[0]).toBe("X");
    expect(result[1]).toBe("Y");
  });
});
