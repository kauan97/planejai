import { describe, expect, it } from "vitest";
import { DESTINATIONS, type Destination } from "@/data/destinations";
import { buildItinerary, buildVersions, placeById } from "./engine";
import { DEFAULTS } from "./query";

const today = "2026-12-28";
const groups = (Object.values(DESTINATIONS) as readonly Destination[]).flatMap((d) => (d.sameVisit ?? []).map((ids) => ({ dest: d.id, ids })));

const trip = (patch: Partial<typeof DEFAULTS>) => {
  const t = { ...DEFAULTS, destino: "urubici", dias: 6, lugares: ["nature"], ...patch } as typeof DEFAULTS;
  const it = buildItinerary(t, buildVersions(t)[0]!, { today });
  return it.days.flatMap((d) => d.stops.map((s) => s.place.id));
};

describe("one visit, one suggestion", () => {
  it("every place of a group exists", () => {
    for (const { dest, ids } of groups) for (const id of ids) expect(placeById(dest as never, id), `${dest}/${id}`).not.toBeNull();
  });

  it("never suggests two falls of the same trail", () => {
    for (const dias of [3, 5, 7, 9])
      for (const ritmo of ["calm", "balanced", "full"]) {
        const ids = trip({ dias, ritmo } as never);
        for (const g of groups) expect(ids.filter((id) => g.ids.includes(id)).length, `${dias} ${ritmo}`).toBeLessThanOrEqual(1);
      }
  });

  it("keeps both when the person asks for both", () => {
    const ids = trip({ quero: ["cascata-do-avencal", "cascata-mundo-novo"] } as never);
    expect(ids).toEqual(expect.arrayContaining(["cascata-do-avencal", "cascata-mundo-novo"]));
  });
});
