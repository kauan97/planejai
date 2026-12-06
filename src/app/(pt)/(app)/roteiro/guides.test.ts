import { describe, expect, it } from "vitest";
import { tripGuides } from "./guides";

const T = (pagina: string) => ({ href: `/destinos/florianopolis/${pagina}`, label: pagina });
const ALL = { kids: T("com-criancas"), rain: T("chuva"), january: T("janeiro"), carnival: T("carnaval"), winter: T("inverno") };
const days = (...dates: string[]) => dates.map((date) => ({ date, rainChance: null }));

describe("guides for this trip in the summary (06/12/2026)", () => {
  it("Carnival first, then kids; never more than 2", () => {
    // Carnival 2027: Easter 28/03 → Tuesday 09/02.
    expect(tripGuides({ criancas: [5] }, days("2027-02-07", "2027-02-08"), null, ALL).map((g) => g.label)).toEqual(["carnaval", "com-criancas"]);
  });
  it("January, winter and a rainy month by the dates and the climate; only guides that exist", () => {
    expect(tripGuides({ criancas: [] }, days("2027-01-10"), { rainy_days: 8 }, ALL).map((g) => g.label)).toEqual(["janeiro"]);
    expect(tripGuides({ criancas: [] }, days("2027-07-10"), { rainy_days: 13 }, ALL).map((g) => g.label)).toEqual(["inverno", "chuva"]);
    expect(tripGuides({ criancas: [] }, days("2027-07-10"), { rainy_days: 13 }, { rain: T("chuva") }).map((g) => g.label)).toEqual(["chuva"]);
    expect(tripGuides({ criancas: [] }, days("2027-04-10"), { rainy_days: 6 }, ALL)).toEqual([]);
    expect(tripGuides({ criancas: [3] }, days("2027-04-10"), null, undefined)).toEqual([]);
  });
});
