import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATIONS, DESTINATION_IDS } from "@/data/destinations";
import { tourOptions } from "./tours";

describe("tour options of the signup form", () => {
  it("lists programs by name and links by slug and kind, sorted", () => {
    const f = tourOptions("florianopolis");
    expect(f).toContainEqual({ id: "ilha-do-campeche", name: "Ilha do Campeche (passeio de barco)" });
    expect(f.map((t) => t.name)).toEqual([...f.map((t) => t.name)].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });
  it("a city without tours.json has none", () => {
    expect(tourOptions("garopaba")).toEqual([]);
  });
  it("every city with a tours.json is in the form (a new city's file must be imported in tours.ts)", () => {
    for (const id of DESTINATION_IDS) {
      const file = join(DESTINATIONS[id].dataDir, "tours.json");
      if (!existsSync(file)) continue;
      const t = JSON.parse(readFileSync(file, "utf8")) as { programs: unknown[]; links: { type?: string }[] };
      expect(tourOptions(id), id).toHaveLength(t.programs.length + t.links.filter((l) => l.type).length);
    }
  });
});
