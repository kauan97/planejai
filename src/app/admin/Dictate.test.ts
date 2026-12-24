import { describe, expect, it } from "vitest";
import { appendDictation } from "./Dictate";

describe("appendDictation", () => {
  it("capitalizes the first words in an empty field", () => {
    expect(appendDictation("", " no guia de Bombinhas")).toBe("No guia de Bombinhas");
  });
  it("joins with a single space after typed text", () => {
    expect(appendDictation("no guia de BC  ", "a foto está torta")).toBe("no guia de BC a foto está torta");
  });
  it("capitalizes after a full stop", () => {
    expect(appendDictation("Arrume o guia.", "depois suba")).toBe("Arrume o guia. Depois suba");
  });
  it("ignores empty speech", () => {
    expect(appendDictation("texto", "   ")).toBe("texto");
  });
});
