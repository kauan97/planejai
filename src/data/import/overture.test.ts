import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../destinations";
import { buildOverturePlaces, MIN_CONFIDENCE, regionOf, selectRows, type OvertureRow } from "./overture";

const row = (over: Partial<OvertureRow>): OvertureRow => ({
  id: "o1", name: "Bar do Zé", category: "bar", confidence: 0.9, status: "open", lat: -27.59, lng: -48.46, locality: "Florianópolis", website: null, phone: null, ...over,
});
const towns = DESTINATIONS.florianopolis.searchTowns;

describe("Overture import", () => {
  it("keeps our kinds, open and confident, in the agreed towns (normalizing the spelling)", () => {
    const rows = [
      row({ id: "a" }),
      row({ id: "b", category: "dental_clinic", name: "Clínica" }),
      row({ id: "c", confidence: MIN_CONFIDENCE - 0.01, name: "Pouco provável" }),
      row({ id: "d", status: "permanently_closed", name: "Fechado" }),
      row({ id: "e", locality: "Biguaçu", name: "Fora da área" }),
      row({ id: "f", locality: "FLORIANOPOLIS", name: "Pousada Sol", category: "private_lodging", lat: -27.6 }),
      row({ id: "g", name: null }),
    ];
    const kept = selectRows(rows, [], towns);
    expect(kept.map((r) => r.id)).toEqual(["a", "f"]);
    expect(kept[1]).toMatchObject({ kind: "lodging", locality: "Florianópolis" }); // Airbnb-like rentals are lodging
  });

  it("drops what OSM already has (same name close by) and Overture's own duplicates", () => {
    const osm = [{ name: "Restaurante Bar do Zé", geo: { lat: -27.5901, lng: -48.4601 } }];
    expect(selectRows([row({})], osm, towns)).toEqual([]);
    expect(selectRows([row({}), row({ id: "o2", confidence: 0.8 })], [], towns).map((r) => r.id)).toEqual(["o1"]);
    // Same name far away is another place (a chain).
    expect(selectRows([row({})], [{ name: "Bar do Zé", geo: { lat: -27.7, lng: -48.5 } }], towns)).toHaveLength(1);
  });

  it("skips chocolate shops filed as eateries", () => {
    expect(selectRows([row({ name: "Cacau Show", category: "casual_eatery" })], [], towns)).toEqual([]);
  });

  it("gives stable slugs shared with OSM's ids.json and a region by the nearest center", () => {
    const kept = selectRows([row({})], [], towns);
    const first = buildOverturePlaces(DESTINATIONS.florianopolis, kept, {}, ["bar-do-ze"]); // "bar-do-ze" is an OSM slug
    expect(first.places[0]).toMatchObject({ id: "bar-do-ze-florianopolis", region: "lagoa", kind: "bar" });
    // Run again: same slug for the same Overture id.
    expect(buildOverturePlaces(DESTINATIONS.florianopolis, kept, first.ids).places[0]!.id).toBe(first.places[0]!.id);
    // Same name in the same town: the short Overture id tells them apart (no "undefined").
    const twins = selectRows([row({ id: "aaaaaaaaaaaa1", name: "Subway" }), row({ id: "bbbbbbbbbbbb2", name: "Subway", lat: -27.62 })], [], towns);
    const both = buildOverturePlaces(DESTINATIONS.florianopolis, twins, {}).places.map((p) => p.id).sort();
    expect(both).toEqual(["subway", "subway-florianopolis"]);
    expect(regionOf(DESTINATIONS.florianopolis, { lat: -27.6, lng: -48.63 })).toBe("continente"); // São José
  });
});
