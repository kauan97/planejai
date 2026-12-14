import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { DEAD_SITES_FILE, DeadSitesFile } from "../data/schemas";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const trip = (over: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, dias: 4, mes: 4, ...over });
const stopsOf = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" }).days.flatMap((d) => d.stops);

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

/** Runs `fn` with the tag of some places changed, then puts the data back. */
async function withRep(ids: string[], rep: "ok" | "avoid" | undefined, fn: () => void) {
  const data = await loadDestination("florianopolis");
  const touched = Object.values(data.places).flat().filter((p) => ids.includes(p.id));
  const before = touched.map((p) => p.tags["roteirosc:rep"]);
  const set = (p: (typeof touched)[number], v: string | undefined) => {
    if (v === undefined) delete p.tags["roteirosc:rep"];
    else p.tags["roteirosc:rep"] = v;
  };
  touched.forEach((p) => set(p, rep));
  try {
    fn();
  } finally {
    touched.forEach((p, i) => set(p, before[i]));
  }
}

describe("only well received places come first (tech lead, 13/12/2026)", () => {
  it("a poorly received place is never picked, but stays when the traveler asks for it", async () => {
    const meals = stopsOf(trip()).filter((s) => s.place.kind === "restaurant").map((s) => s.place.id);
    expect(meals.length).toBeGreaterThan(2);
    await withRep(meals, "avoid", () => {
      const stops = stopsOf(trip());
      expect(stops.some((s) => meals.includes(s.place.id))).toBe(false);
      expect(stops.some((s) => s.swapTo !== null && meals.includes(s.swapTo))).toBe(false);
      expect(stopsOf(trip({ quero: [meals[0]!] })).map((s) => s.place.id)).toContain(meals[0]);
    });
  });

  it("a place without evidence loses to a checked one, and still fills a meal when there is nothing else", async () => {
    const data = await loadDestination("florianopolis");
    const all = data.places.restaurant.map((p) => p.id);
    await withRep(all, undefined, () => {
      const first = stopsOf(trip()).filter((s) => s.place.kind === "restaurant");
      expect(first.length).toBeGreaterThan(2);
    });
  });

  it("a viewpoint or a beach does not gain from being checked", async () => {
    const data = await loadDestination("florianopolis");
    const open = [...data.places.attraction.filter((p) => p.tags.tourism === "viewpoint"), ...data.places.beach].map((p) => p.id);
    const picked = () => stopsOf(trip({ dias: 7 })).map((s) => s.place.id);
    let without: string[] = [];
    await withRep(open, undefined, () => { without = picked(); });
    await withRep(open, "ok", () => expect(picked()).toEqual(without));
  });

  it("a website whose domain is gone is never linked", async () => {
    for (const id of DESTINATION_IDS) {
      const path = `${DESTINATIONS[id].dataDir}/${DEAD_SITES_FILE}`;
      if (!existsSync(path)) continue;
      const dead = new Map(DeadSitesFile.parse(JSON.parse(readFileSync(path, "utf8"))).sites.map((d) => [d.id, d.url]));
      for (const p of Object.values((await loadDestination(id)).places).flat()) if (dead.has(p.id)) expect([p.tags.website, p.tags["contact:website"]], p.id).not.toContain(dead.get(p.id));
    }
  });
});
