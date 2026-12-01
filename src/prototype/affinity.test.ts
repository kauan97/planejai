import { describe, expect, it } from "vitest";
import type { PlaceDraft } from "../data/schemas";
import { affinityScore, draftBlocks, draftBonus, draftDuration, NEUTRAL, profileOf } from "./affinity";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { destinationData } from "./data";

const DESTINATION_DATA = Object.fromEntries(DESTINATION_IDS.map((id) => [id, destinationData(id)])) as Record<(typeof DESTINATION_IDS)[number], ReturnType<typeof destinationData>>;
import { buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const trip = (overrides: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, ...overrides });

const draft = (overrides: Partial<PlaceDraft> = {}): PlaceDraft => ({
  id: "praia-teste",
  kind: "beach",
  display_name: "Praia Teste",
  skip: null,
  affinity: { beach_quiet: 0.9, nature: 0.7, crowd: 0.2 },
  categories: ["economico", "conforto", "luxo"],
  duration_minutes: { min: 120, typical: 240 },
  best_slots: ["morning", "afternoon"],
  constraints: { stroller: null, wheelchair: null, pet: null, min_kid_age: null, requires_daylight: null, requires_car: null, dirt_road: null, access: "direct" },
  weather: { rain_ok: false, needs_calm_sea: null, bad_wind_from: [] },
  why_templates: ["Praia de teste, calma e pouco movimentada."],
  description: null,
  facts: {},
  review_notes: [],
  verification: "ai_extracted",
  sources: [{ type: "osm", ref: "way/1", fetched_at: "2026-11-06" }],
  updated_at: "2026-11-09",
  ...overrides,
});
const ctx = { category: "conforto" as const, hasCar: true, needsEasyAccess: false };

describe("profileOf", () => {
  it("keeps every dimension neutral when nothing was answered", () => {
    const p = profileOf(trip({ conhece: "any", badalado: "any", ritmo: "any", noite: [], ocasiao: "any" }));
    expect(Object.values(p).every((v) => v === NEUTRAL)).toBe(true);
  });

  it("maps quiz answers to the same dimensions as the places", () => {
    const p = profileOf(trip({ lugares: ["beach_quiet"], noite: ["live_music"], badalado: "hidden", criancas: [3] }));
    expect(p.beach_quiet).toBe(1);
    expect(p.beach_lively).toBeLessThan(NEUTRAL);
    expect(p.live_music).toBe(1);
    expect(p.hidden_gem).toBeGreaterThan(0.8);
    expect(p.kids).toBe(1);
    expect(p.effort).toBeLessThanOrEqual(0.3);
  });
});

describe("affinityScore", () => {
  it("rewards what the traveler likes and is 0 for a neutral profile", () => {
    const quiet = profileOf(trip({ lugares: ["beach_quiet"] }));
    expect(affinityScore(quiet, { beach_quiet: 0.9 })).toBeGreaterThan(affinityScore(quiet, { beach_lively: 0.9 }));
    expect(affinityScore(profileOf(trip({ conhece: "any", badalado: "any", ritmo: "any", noite: [], ocasiao: "any" })), { beach_quiet: 1 })).toBe(0);
  });

  it("treats crowd and effort as ceilings: only places above them lose points", () => {
    const calm = profileOf(trip({ evitar: ["crowds"] }));
    expect(affinityScore(calm, { crowd: 0.9 })).toBeLessThan(0);
    expect(affinityScore(calm, { crowd: 0 })).toBe(0);
  });
});

describe("draftBlocks", () => {
  it("applies the draft constraints as hard filters", () => {
    expect(draftBlocks(trip({ criancas: [4] }), draft({ constraints: { ...draft().constraints, min_kid_age: 8 } }), ctx)).toMatch(/idade/);
    expect(draftBlocks(trip(), draft({ constraints: { ...draft().constraints, access: "boat" } }), { ...ctx, needsEasyAccess: true })).toMatch(/barco/);
    expect(draftBlocks(trip(), draft({ constraints: { ...draft().constraints, requires_car: true } }), { ...ctx, hasCar: false })).toMatch(/carro/);
    expect(draftBlocks(trip(), draft({ categories: ["luxo"] }), { ...ctx, category: "mochileiro" })).toMatch(/categoria/);
    expect(draftBlocks(trip({ criancas: [10] }), draft({ constraints: { ...draft().constraints, min_kid_age: 8 } }), ctx)).toBeNull();
  });
});

describe("draftBonus and draftDuration", () => {
  it("prefers the slots the draft names", () => {
    const p = profileOf(trip());
    expect(draftBonus(p, draft(), "morning")).toBeGreaterThan(draftBonus(p, draft(), "night"));
  });

  it("keeps the draft duration within a band around the engine default", () => {
    expect(draftDuration(undefined, 150)).toBe(150);
    expect(draftDuration(draft({ duration_minutes: { min: 300, typical: 600 } }), 150)).toBe(195);
    expect(draftDuration(draft({ duration_minutes: { min: 10, typical: 20 } }), 150)).toBe(90);
  });
});

describe("drafts in the engine", () => {
  it("never shows a skipped or rejected draft", () => {
    for (const id of DESTINATION_IDS) {
      const dir = join(DESTINATIONS[id].dataDir, "drafts");
      if (!readdirSync(dir).length) continue; // a city still being curated has no drafts yet
      const skipped = new Set(
        readdirSync(dir).flatMap((f) => (JSON.parse(readFileSync(join(dir, f), "utf8")) as PlaceDraft[]).filter((d) => d.skip).map((d) => d.id)),
      );
      expect(skipped.size).toBeGreaterThan(0);
      for (const list of Object.values(DESTINATION_DATA[id].places)) for (const p of list) expect(skipped.has(p.id)).toBe(false);
    }
  });

  it("keeps places a draft rules out for the group out of the itinerary (2-year-old)", () => {
    const t = trip({ criancas: [2], dias: 5, mes: 1 });
    const { drafts } = DESTINATION_DATA.florianopolis;
    for (const version of buildVersions(t)) {
      for (const day of buildItinerary(t, version, { today: "2026-11-09" }).days) {
        for (const stop of day.stops) {
          const c = drafts.get(stop.place.id)?.constraints;
          if (!c) continue;
          expect(c.min_kid_age == null || c.min_kid_age <= 2).toBe(true);
          expect(c.access === "trail" || c.access === "boat").toBe(false);
        }
      }
    }
  });

  it("leads the reasons with the draft's own reason", () => {
    const t = trip({ dias: 3, mes: 3 });
    const stops = buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" }).days.flatMap((d) => d.stops);
    const withDraft = stops.find((s) => DESTINATION_DATA.florianopolis.drafts.has(s.place.id))!;
    expect(withDraft.why[0]).toBe(DESTINATION_DATA.florianopolis.drafts.get(withDraft.place.id)!.why_templates[0]);
  });
});
