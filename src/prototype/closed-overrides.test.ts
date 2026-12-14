import { existsSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { CLOSED_OVERRIDES_FILE, ClosedOverridesFile } from "../data/schemas";
import { loadDestination } from "./data";
import { catalogOf } from "./engine";

const DIRS: Record<string, string> = { florianopolis: "floripa" };

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
});

describe("hand-checked removals (13/12/2026: duplicates marked `engano` were still recommended)", () => {
  it("no closed, duplicate or misplaced place is in any city", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const id of DESTINATION_IDS) {
      const path = `data/${DIRS[id] ?? id}/${CLOSED_OVERRIDES_FILE}`;
      if (!existsSync(path)) continue;
      const present = new Set(catalogOf(id).map((p) => p.id));
      const out = ClosedOverridesFile.parse(JSON.parse(readFileSync(path, "utf8"))).filter((c) => c.tipo !== "reforma" || c.ate! >= today);
      expect(out.filter((c) => present.has(c.id)).map((c) => c.id), id).toEqual([]);
    }
  });
});
