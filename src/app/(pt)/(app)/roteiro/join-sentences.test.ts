import { describe, expect, it } from "vitest";
import { joinSentences } from "./join-sentences";

describe("joinSentences", () => {
  it("joins the reasons into one paragraph with a single period each", () => {
    expect(joinSentences(["Cozinha: regional", "Combina com o jeito que vocês gostam de comer.", "Perto da sua hospedagem;"])).toBe(
      "Cozinha: regional. Combina com o jeito que vocês gostam de comer. Perto da sua hospedagem.",
    );
  });

  it("skips empty parts and returns nothing for no reasons", () => {
    expect(joinSentences(["", "  ", "Abre às 18h"])).toBe("Abre às 18h.");
    expect(joinSentences([])).toBe("");
  });
});
