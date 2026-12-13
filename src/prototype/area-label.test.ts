import { beforeAll, describe, expect, it } from "vitest";
import { loadDestination } from "./data";
import { areaLabelOf, placeById } from "./engine";

/** The map card says the neighborhood, not "Norte da ilha" (tech lead, 13/12/2026). */
describe("areaLabelOf", () => {
  beforeAll(async () => {
    await Promise.all([loadDestination("florianopolis"), loadDestination("blumenau"), loadDestination("urubici")]);
  });

  it("names the neighborhood of the place", () => {
    expect(areaLabelOf("florianopolis", placeById("florianopolis", "trattoria-di-mari")!)).toBe("Santinho");
  });

  it("says which town a Centro belongs to", () => {
    expect(areaLabelOf("blumenau", placeById("blumenau", "restaurante-maass")!)).toBe("Centro de Pomerode");
  });

  it("outside every boundary, says the nearest neighborhood, and the region when nothing is near", () => {
    const lagoa = placeById("florianopolis", "a-casa-do-sushi")!;
    expect(areaLabelOf("florianopolis", lagoa)).toBe("perto de Lagoa da Conceição");
    expect(areaLabelOf("florianopolis", lagoa, "es")).toBe("cerca de Lagoa da Conceição");
    expect(areaLabelOf("urubici", { ...placeById("urubici", "trilha-da-goiabinha")! })).not.toContain("perto");
  });
});
