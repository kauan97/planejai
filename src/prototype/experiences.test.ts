import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { EXPERIENCES_FILE, ExperiencesFile } from "../data/schemas";
import { buildItinerary, buildVersions, itineraryCosts, placeById, roleFor } from "./engine";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";

/** Breweries and colonial cafés (tech lead, 06/12/2026): every city, now and later. */
describe("breweries and colonial cafés", () => {
  it.each(DESTINATION_IDS)("%s declares its list (experiences.json), even an empty one with the reason", (id) => {
    const path = join(DESTINATIONS[id].dataDir, EXPERIENCES_FILE);
    expect(existsSync(path), `${path}: rode a curadoria do checklist (cafés e cervejarias)`).toBe(true);
    expect(() => ExperiencesFile.parse(JSON.parse(readFileSync(path, "utf8")))).not.toThrow();
  });

  const blumenau = (patch: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, destino: "blumenau", dias: 4, mes: 3, adultos: 2, criancas: [], ...patch }) as TripParams;
  const build = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-06" });
  const stops = (t: TripParams) => build(t).days.flatMap((d) => d.stops);

  it("Vale Europeu: one colonial café in an afternoon, from 15h30, with the light-dinner tip and its price in the meals", () => {
    const t = blumenau();
    const it0 = build(t);
    const teas = it0.days.flatMap((d) => d.stops).filter((s) => s.role === "teatime");
    expect(teas).toHaveLength(1);
    expect(teas[0]!.slot).toBe("afternoon");
    expect(teas[0]!.start >= "15:30").toBe(true);
    expect(it0.days.find((d) => d.stops.includes(teas[0]!))!.tips.join(" ")).toMatch(/café colonial é farto/);
    const withTea = itineraryCosts(t, it0).lines.find((l) => l.key === "meals")!.value;
    const without = itineraryCosts(t, { ...it0, days: it0.days.map((d) => ({ ...d, stops: d.stops.filter((s) => s.role !== "teatime") })) }).lines.find((l) => l.key === "meals")!.value;
    expect(withTea).toBeGreaterThan(without);
  });

  it("a brewery tour only for a group of adults (never offered to a family)", () => {
    expect(stops(blumenau()).filter((s) => s.role === "brewery")).toHaveLength(1);
    expect(stops(blumenau({ criancas: [8] })).some((s) => s.role === "brewery")).toBe(false);
  });

  it("no colonial café on the beach coast; a brewery without a tour is never an afternoon program", () => {
    expect(stops({ ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 3 } as TripParams).some((s) => s.role === "teatime")).toBe(false);
    const tracado = placeById("urubici", "tracado-cervejaria")!;
    expect(roleFor("afternoon", tracado)).toBeNull();
    expect(roleFor("night", tracado)).toBe("night");
  });
});
