import { beforeAll, describe, expect, it } from "vitest";
import { LISTED_IDS } from "../data/destinations";
import { loadDestination } from "./data";
import { buildItinerary, buildVersions, isAboutDrinks, kindLabelOf, placeById } from "./engine";
import { parseTrip } from "./params";
import { understand } from "./understand";

const build = (raw: Record<string, string>) => {
  const t = parseTrip({ de: "3550308", dias: "5", adultos: "2", mes: "1", ...raw });
  return buildVersions(t).map((v) => buildItinerary(t, v));
};
const stopsOf = (raw: Record<string, string>) => build(raw).flatMap((i) => i.days.flatMap((d) => d.stops));
const tastings = (raw: Record<string, string>) => stopsOf(raw).filter((s) => s.role === "brewery" || s.role === "winery");

/** A brewery on the trip of someone who does not drink, and "Trocar" with another one (tech lead, 13/12/2026). */
describe("breweries and wineries", () => {
  beforeAll(async () => {
    await Promise.all(LISTED_IDS.map((id) => loadDestination(id)));
  });

  it("never come in by themselves without being asked for", () => {
    for (const destino of LISTED_IDS) {
      expect(tastings({ destino, noite: "live_music,sunset_drinks" }).map((s) => s.place.id), destino).toEqual([]);
      // Nor disguised as a sight (Leone di Venezia came in as "culture", 13/12/2026).
      const lugares = "culture,gastronomy,nature";
      expect(stopsOf({ destino, dias: "7", lugares, evitar: "alcohol" }).filter((s) => /^(brewery|winery)/.test(s.place.tags["roteirosc:experience"] ?? "")).map((s) => s.place.id), destino).toEqual([]);
    }
  });

  it("come in when asked for, and a winery on a honeymoon in the mountains", () => {
    expect(tastings({ destino: "florianopolis", inclui: "brewery" }).length).toBeGreaterThan(0);
    expect(tastings({ destino: "urubici", ocasiao: "honeymoon" }).length).toBeGreaterThan(0);
  });

  it("stay out of the days and of every \"Trocar\" for who does not drink", () => {
    for (const destino of LISTED_IDS) {
      for (const s of stopsOf({ destino, evitar: "alcohol", noite: "live_music,party", ritmo: "intense", inclui: "brewery,winery" })) {
        for (const id of [s.place.id, ...s.alternatives]) {
          expect(/^(brewery|winery)/.test(placeById(destino, id)!.tags["roteirosc:experience"] ?? ""), `${destino}: ${id}`).toBe(false);
        }
      }
    }
  });

  it("swap first for something else: a sweet stop or a sight, all close by", () => {
    for (const [destino, extra] of [["florianopolis", { inclui: "brewery" }], ["garopaba", { inclui: "brewery" }], ["urubici", { ocasiao: "honeymoon" }]] as const) {
      const found = tastings({ destino, ...extra });
      expect(found.length, destino).toBeGreaterThan(0);
      for (const s of found) {
        const others = s.alternatives.filter((id) => id !== s.place.id);
        expect(others.length, `${destino}: ${s.place.id}`).toBeGreaterThan(1);
        expect(isAboutDrinks(placeById(destino, others[0]!)!), `${destino}: ${others[0]}`).toBe(false);
      }
    }
  });

  it("the sweet stop and the brewery say what they are", () => {
    const s = tastings({ destino: "florianopolis", inclui: "brewery" })[0]!;
    const treat = placeById("florianopolis", s.alternatives[1]!)!;
    expect(["Sorveteria", "Café"]).toContain(kindLabelOf(treat));
    expect(kindLabelOf(s.place)).toBe("Cervejaria");
  });

  it("the swapped ice cream stays on the day", () => {
    const t = parseTrip({ destino: "florianopolis", de: "3550308", dias: "5", adultos: "2", mes: "1", inclui: "brewery" });
    const v = buildVersions(t)[0]!;
    const first = buildItinerary(t, v);
    const day = first.days.findIndex((d) => d.stops.some((s) => s.role === "brewery"));
    const at = first.days[day]!.slots.indexOf("afternoon");
    const id = first.days[day]!.stops.find((s) => s.role === "brewery")!.alternatives[1]!;
    const pins = first.days.map((d) => ({ stops: d.slots.map((slot) => d.stops.find((s) => s.slot === slot)?.place.id ?? null), rain: null }));
    pins[day]!.stops[at] = id;
    const again = buildItinerary(t, v, { pins }).days[day]!.stops.find((s) => s.slot === "afternoon")!;
    expect(again.place.id).toBe(id);
    expect(again.role).toBe("treat");
    expect(again.alternatives.length).toBeGreaterThan(1);
  });

  it("reads it from the text, without taking coffee for alcohol", () => {
    const avoid = (text: string) => understand(text).trip.evitar ?? [];
    expect(avoid("casal, 5 dias em Floripa, não bebemos")).toContain("alcohol");
    expect(avoid("5 dias em Blumenau, não gosto de cerveja")).toContain("alcohol");
    expect(avoid("5 dias em Floripa, não bebo café")).not.toContain("alcohol");
  });
});
