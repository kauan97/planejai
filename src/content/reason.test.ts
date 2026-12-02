import { describe, expect, it } from "vitest";
import { guideReason } from "./reason";

describe("guide reasons", () => {
  it("drops the inline source and keeps the sentence", () => {
    expect(guideReason("Praia longa de mar aberto no Sul da Ilha, marcada no OSM como ponto de surfe.")).toBe("Praia longa de mar aberto no Sul da Ilha, com ponto de surfe.");
    expect(guideReason("Ponte mais antiga, com obra iniciada em 1922 (OSM) e inaugurada em 1926.")).toBe("Ponte mais antiga, com obra iniciada em 1922 e inaugurada em 1926.");
    expect(guideReason("Mirante com vista, segundo o OSM, na serra leste.")).toBe("Mirante com vista, na serra leste.");
  });
  it("never prints opening days or hours in a guide", () => {
    expect(guideReason("Casa de sushi no Campeche, aberta à noite de segunda a sábado.")).toBeNull();
    expect(guideReason("Café aberto das 8h às 18h.")).toBeNull();
    expect(guideReason("Peixes no Campeche, no sul da ilha.")).toBe("Peixes no Campeche, no sul da ilha.");
  });
});
