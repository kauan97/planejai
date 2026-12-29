import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions } from "./engine";
import { placeNotes, tripNotices, type TripNoticeContext } from "./notices";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${start}T12:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const ctx = (destino: string, start: string, n: number, extra: Partial<TripNoticeContext> = {}): TripNoticeContext => ({ destino, dates: days(start, n), hasCar: false, pet: false, placeIds: new Set(), ...extra });
const ids = (c: TripNoticeContext) => tripNotices(c, "pt").map((n) => n.id);

describe("season and place notices (data plan, step 4)", () => {
  it("TPA in Bombinhas: only by car, only between 15/11 and 15/04, only while the 2026/27 value holds", () => {
    expect(ids(ctx("bombinhas", "2027-01-10", 4, { hasCar: true }))).toContain("tpa-bombinhas");
    expect(ids(ctx("bombinhas", "2027-01-10", 4))).not.toContain("tpa-bombinhas"); // bus
    expect(ids(ctx("bombinhas", "2027-06-10", 4, { hasCar: true }))).not.toContain("tpa-bombinhas");
    expect(ids(ctx("bombinhas", "2026-11-12", 4, { hasCar: true }))).toContain("tpa-bombinhas"); // touches 15/11
    expect(ids(ctx("bombinhas", "2027-11-20", 4, { hasCar: true }))).not.toContain("tpa-bombinhas"); // next season: re-check first
    expect(ids(ctx("florianopolis", "2027-01-10", 4, { hasCar: true }))).not.toContain("tpa-bombinhas");
  });

  it("Réveillon and Carnaval, per destination", () => {
    expect(ids(ctx("balneario-camboriu", "2026-12-28", 5))).toContain("reveillon-bc");
    expect(ids(ctx("florianopolis", "2026-12-28", 5))).toContain("reveillon-floripa");
    expect(ids(ctx("balneario-camboriu", "2026-12-10", 5))).not.toContain("reveillon-bc");
    // Easter 2027 is 28/03, so Carnival Monday is 08/02.
    expect(ids(ctx("balneario-camboriu", "2027-02-06", 3))).toContain("carnaval-bc");
    expect(ids(ctx("balneario-camboriu", "2027-02-15", 3))).not.toContain("carnaval-bc");
    expect(ids(ctx("urubici", "2027-02-06", 3))).toEqual([]);
  });

  it("place notes: Corvo Branco road all year, ice only in the cold months; Beto Carrero only with a pet", () => {
    const summer = placeNotes("serra-corvo-branco", { month: 1, pet: false, start: "2027-01-10" }, "pt");
    const winter = placeNotes("serra-corvo-branco", { month: 7, pet: false, start: "2027-07-10" }, "pt");
    expect(summer).toHaveLength(1);
    expect(summer[0]).not.toMatch(/gelo/);
    expect(winter[0]).toMatch(/gelo/);
    expect(placeNotes("beto-carrero-world", { month: 1, pet: false, start: "2027-01-10" }, "pt")).toEqual([]);
    expect(placeNotes("beto-carrero-world", { month: 1, pet: true, start: "2027-01-10" }, "es")[0]).toMatch(/Mascota/);
  });

  it("the itinerary carries them: Bombinhas by car in January shows the TPA", () => {
    const trip = { ...DEFAULTS, destino: "bombinhas", dias: 4, mes: 1, inicio: "2027-01-10", chegada: "own_car" } as TripParams;
    const v = buildVersions(trip)[0]!;
    const it = buildItinerary(trip, v, { today: "2026-11-09" });
    expect(v.arrival.mode).toBe("own_car");
    expect(it.notices.map((n) => n.id)).toContain("tpa-bombinhas");
    expect(it.notices[0]!.source.url).toMatch(/^https:/);
  });

  it("does not offer the Morro da Igreja to a trip that already goes there", () => {
    const at = (ids: string[]) => placeNotes("serra-corvo-branco", { month: 1, pet: false, start: "2027-01-10", tripPlaces: new Set(ids) }, "pt").join();
    expect(at([])).toContain("Quer ver também o Morro da Igreja");
    expect(at(["morro-da-igreja"])).not.toContain("Morro da Igreja");
    expect(at(["morro-da-igreja"])).toContain("SC-370");
  });
});
