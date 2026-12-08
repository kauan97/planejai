import { mkdirSync, writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { loadDestination, loadOrigins } from "./data";
import { CASES, report, runCase } from "./trip-personas.eval";

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

describe("50 trip profiles (npm run eval:trips)", () => {
  it("every profile builds an itinerary, and the report is written", () => {
    const results = CASES.map(runCase);
    expect(results.every((r) => r.itinerary.days.length > 0)).toBe(true);
    mkdirSync(".cache/eval", { recursive: true });
    writeFileSync(".cache/eval/trip-personas.md", report(results));
    if (process.env.EVAL_STRICT === "1") expect(results.flatMap((r) => r.checks.filter((x) => !x.ok).map((x) => `${r.c.id}: ${x.name} ${x.detail}`))).toEqual([]);
  }, 20_000); // 50 full itineraries: ~3 s alone, more when the machine is busy (qa:layout in parallel)
});
