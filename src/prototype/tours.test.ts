import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { TOURS_FILE, ToursFile } from "../data/schemas";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions, includeOptions, placePrice, tourOffer } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const trip = (over: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, dias: 5, mes: 1, categoria: "conforto", ...over });
const build = (t: TripParams) => {
  const version = buildVersions(t)[0]!;
  return { version, it: buildItinerary(t, version, { today: "2026-12-14" }) };
};
const toursOf = (t: TripParams) => build(t).it.days.flatMap((d) => d.stops.filter((s) => s.place.tags["roteirosc:tour"]).map((s) => ({ ...s, day: d.number })));

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

describe("paid programs (docs/desenho-passeios-pagos.md)", () => {
  const CASES = [
    ["florianopolis", "boat"], ["florianopolis", "guided_tour"], ["balneario-camboriu", "boat"],
    ["bombinhas", "boat"], ["urubici", "adventure"], ["blumenau", "adventure"],
  ] as const;

  it.each(CASES)("%s: asked for, the %s comes in once, with its warning and no invented price", (destino, kind) => {
    const t = trip({ destino, inclui: [kind] });
    expect(includeOptions(t)).toContain(kind);
    const found = toursOf(t).filter((s) => s.place.tags["roteirosc:tour"] === kind);
    expect(found).toHaveLength(1);
    expect(found[0]!.notes.length).toBeGreaterThan(0);
    if (found[0]!.role === "tour") expect(placePrice(found[0]!.place, "conforto").kind).toBe("check");
  });

  it("an island by boat takes its whole morning, and lunch comes after it (it read 9h to 10h55 until 14/12/2026)", () => {
    const { it: plan } = build(trip({ destino: "florianopolis", inclui: ["boat"] }));
    const stops = plan.days.find((d) => d.stops.some((s) => s.place.tags["roteirosc:tour"] === "boat"))!.stops;
    expect(stops[0]!.end >= "13:00").toBe(true);
    expect(stops[1]!.start >= stops[0]!.end).toBe(true);
  });

  it("a program of ours never comes in by itself: only asked for or accepted", () => {
    for (const destino of DESTINATION_IDS)
      for (const lugares of [[], ["nature"], ["culture"], ["beach_lively"]] as TripParams["lugares"][])
        expect(build(trip({ destino, lugares, dias: 7 })).it.days.flatMap((d) => d.stops).filter((s) => s.role === "tour"), destino).toEqual([]);
  });

  it("accepting the offer puts that very program in the trip", () => {
    let offers = 0;
    for (const destino of DESTINATION_IDS) {
      const t = trip({ destino });
      const { version, it } = build(t);
      const offer = tourOffer(t, version, it);
      if (!offer) continue;
      offers++;
      const after = buildItinerary({ ...t, inclui: [offer.kind] }, version, { today: "2026-12-14" });
      expect(after.days.flatMap((d) => d.stops).map((s) => s.place.id), destino).toContain(offer.id);
      expect(tourOffer({ ...t, inclui: [offer.kind] }, version, after)?.kind).not.toBe(offer.kind);
    }
    expect(offers).toBeGreaterThan(1);
  });

  it("no boat nor adventure for a pregnant traveler; no minimum height with small children; no pet where it is refused", () => {
    for (const destino of DESTINATION_IDS) {
      const gest = includeOptions(trip({ destino, gest: true }));
      expect(gest, destino).not.toContain("boat");
      expect(gest, destino).not.toContain("adventure");
    }
    expect(includeOptions(trip({ destino: "florianopolis", adultos: 8 }))).not.toContain("guided_tour");
    expect(includeOptions(trip({ destino: "urubici", mobilidade: true }))).not.toContain("adventure");
    expect(includeOptions(trip({ destino: "urubici", criancas: [5] }))).not.toContain("adventure");
    expect(includeOptions(trip({ destino: "balneario-camboriu", pet: true }))).not.toContain("boat");
  });

  it("the data says nothing the pages do not: every item has a source, and the reason has no number", () => {
    for (const id of DESTINATION_IDS) {
      const path = `${DESTINATIONS[id].dataDir}/${TOURS_FILE}`;
      if (existsSync(path)) ToursFile.parse(JSON.parse(readFileSync(path, "utf8")));
    }
  });
});
