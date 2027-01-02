import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { buildItinerary, buildVersions, type Day } from "./engine";
import { previewPlaces } from "./preview-places";
import { DEFAULTS } from "./query";

const day = (number: number, stops: [role: string, name: string][]) => ({ number, stops: stops.map(([role, name]) => ({ slot: "morning", role, place: { name } })) }) as unknown as Day;

describe("previewPlaces", () => {
  it("shows first what only that version visits, in the order of the trip", () => {
    const a = [day(1, [["beach", "A"], ["beach", "B"]]), day(2, [["beach", "C"], ["culture", "D"]])];
    const b = [day(1, [["beach", "A"], ["beach", "B"]]), day(2, [["beach", "E"]])];
    expect(previewPlaces([a, b])).toEqual([["A", "C", "D"], ["A", "B", "E"]]);
  });

  it("leaves meals out, unless there is nothing else", () => {
    expect(previewPlaces([[day(1, [["meal", "Peixe"], ["beach", "A"]])], [day(1, [["meal", "Pizzaria"]])], [day(1, [])]])).toEqual([["A"], ["Pizzaria"], []]);
  });

  it.each(DESTINATION_IDS)("%s: every version shows real places of its own itinerary", (destino) => {
    const trip = { ...DEFAULTS, destino, dias: 4, mes: 3 };
    const all = buildVersions(trip).map((v) => buildItinerary(trip, v, { today: "2026-12-01" }).days);
    previewPlaces(all).forEach((places, i) => {
      expect(places.length).toBeGreaterThan(0);
      expect(all[i]!.flatMap((d) => d.stops.map((x) => x.place.name))).toEqual(expect.arrayContaining(places));
    });
  });
});
