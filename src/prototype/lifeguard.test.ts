import { beforeAll, describe, expect, it } from "vitest";
import { BeachStructureFile } from "../data/schemas";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions, lifeguardSeason } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { textOf } from "./text";

const TAG = "2026/27|2026-12-17|2027-02-14";
const family = (over: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, dias: 5, mes: 1, adultos: 2, criancas: [5], ...over });
const beachStops = (t: TripParams) =>
  buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" })
    .days.flatMap((d) => d.stops)
    .filter((s) => s.role === "beach");

beforeAll(async () => {
  await loadDestination("florianopolis");
  await loadOrigins();
});

/** Runs `fn` with the lifeguard tag on the chosen beaches, then puts the data back. */
async function withLifeguard(pick: (id: string) => boolean, fn: () => void) {
  const data = await loadDestination("florianopolis");
  const touched = data.places.beach.filter((p) => pick(p.id));
  for (const p of touched) p.tags["roteirosc:lifeguard"] = TAG;
  try {
    fn();
  } finally {
    for (const p of touched) delete p.tags["roteirosc:lifeguard"];
  }
}

describe("lifeguard posts (beach-structure.json)", () => {
  it("counts only inside the season dates", () => {
    const p = { tags: { "roteirosc:lifeguard": TAG } };
    expect(lifeguardSeason(p, "2026-12-17")).toBe("2026/27");
    expect(lifeguardSeason(p, "2027-02-14")).toBe("2026/27");
    expect(lifeguardSeason(p, "2026-12-16")).toBeNull();
    expect(lifeguardSeason(p, "2027-02-15")).toBeNull();
    expect(lifeguardSeason({ tags: {} }, "2027-01-10")).toBeNull();
  });

  it("tells a family in season, among the first two lines (the PDF shows two), and never outside the season", async () => {
    const line = textOf("pt").why.lifeguard("2026/27");
    await withLifeguard(
      () => true,
      () => {
        const january = beachStops(family());
        expect(january.length).toBeGreaterThan(0);
        for (const s of january) expect(s.why.slice(0, 2), s.place.id).toContain(line);
        for (const s of beachStops(family({ mes: 4 }))) expect(s.why).not.toContain(line);
      },
    );
  });

  it("says nothing to a couple: the line is for children, older travelers and pregnancy", async () => {
    const line = textOf("pt").why.lifeguard("2026/27");
    await withLifeguard(
      () => true,
      () => {
        for (const s of beachStops(family({ criancas: [] }))) expect(s.why).not.toContain(line);
        expect(beachStops(family({ criancas: [], idosos: 1 })).some((s) => s.why.includes(line))).toBe(true);
      },
    );
  });

  it("is a bonus, not a filter: a beach with a post moves up, the others stay possible", async () => {
    const before = new Set(beachStops(family()).map((s) => s.place.id));
    await withLifeguard(
      (id) => !before.has(id),
      () => {
        const after = beachStops(family()).map((s) => s.place.id);
        expect(after.some((id) => !before.has(id))).toBe(true);
      },
    );
  });

  it("the file needs a source and a season that matches its dates", () => {
    const ok = { lifeguard: { temporada: "2026/27", desde: "2026-12-17", ate: "2027-02-14", fonte: { url: "https://www.cbm.sc.gov.br/", label: "CBMSC" }, praias: [] } };
    expect(BeachStructureFile.safeParse(ok).success).toBe(true);
    expect(BeachStructureFile.safeParse({ lifeguard: { ...ok.lifeguard, fonte: undefined } }).success).toBe(false);
    expect(BeachStructureFile.safeParse({ lifeguard: { ...ok.lifeguard, temporada: "2025/26" } }).success).toBe(false);
    expect(BeachStructureFile.safeParse({ lifeguard: { ...ok.lifeguard, ate: "2026-12-01" } }).success).toBe(false);
  });
});
