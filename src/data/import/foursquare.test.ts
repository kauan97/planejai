import { describe, expect, it } from "vitest";
import type { OverturePlace } from "../schemas";
import { buildFoursquareFile, type FsqRow } from "./foursquare";

const fsq = (over: Partial<FsqRow>): FsqRow => ({ id: "f1", name: "Bar do Zé", lat: -27.6, lng: -48.5, locality: "Florianópolis", closed: null, refreshed: "2026-10-01", website: null, categories: [], ...over });
const ov = (over: Partial<OverturePlace>): OverturePlace => ({
  id: "bar-do-ze",
  overture_id: "o1",
  kind: "bar",
  name: "Bar do Zé",
  geo: { lat: -27.6, lng: -48.5 },
  region: "centro",
  locality: "Florianópolis",
  category: "bar",
  confidence: 0.9,
  website: null,
  phone: null,
  ...over,
});

describe("Foursquare as a second source", () => {
  it("confirms an Overture place with an open twin nearby, not one farther than 80 m or with another name", () => {
    const file = buildFoursquareFile(
      "2026-11-17",
      [fsq({}), fsq({ id: "f2", name: "Pizzaria Bella", lat: -27.61 })],
      [],
      [ov({}), ov({ id: "pizzaria-bella", name: "Pizzaria Bella", geo: { lat: -27.612, lng: -48.5 } }), ov({ id: "outro", name: "Outro Nome" })],
    );
    expect(file.overture_confirmed).toEqual({ "bar-do-ze": "f1" });
  });

  it("a twin not refreshed since 2025 does not confirm", () => {
    expect(buildFoursquareFile("2026-11-17", [fsq({ refreshed: "2016-01-01" })], [], [ov({})]).overture_confirmed).toEqual({});
  });

  it("flags our place as closed only when every twin is closed", () => {
    const osm = [{ id: "cafe-velho", name: "Café Velho", geo: { lat: -27.6, lng: -48.5 } }];
    expect(buildFoursquareFile("2026-11-17", [fsq({ name: "Café Velho", closed: "2025-03-01" })], osm, []).closed).toEqual([{ id: "cafe-velho", fsq_id: "f1", date_closed: "2025-03-01" }]);
    expect(buildFoursquareFile("2026-11-17", [fsq({ name: "Café Velho", closed: "2025-03-01" }), fsq({ id: "f2", name: "Café Velho" })], osm, []).closed).toEqual([]);
  });

  it("lists open night clubs and beach clubs for curation", () => {
    const file = buildFoursquareFile(
      "2026-11-17",
      [
        fsq({ id: "n1", name: "Club X", categories: ["Nightlife Spot > Night Club"] }),
        fsq({ id: "n2", name: "Club Y", categories: ["Nightlife Spot > Night Club"], closed: "2024-01-01" }),
        fsq({ id: "n3", name: "Club Z", categories: ["Nightlife Spot > Night Club"], refreshed: "2016-05-01" }),
        fsq({ id: "n4", name: "Escola de Dança", categories: ["Arts and Entertainment > Dance Studio"] }),
        fsq({ id: "b", categories: ["Dining and Drinking > Bar"] }),
      ],
      [],
      [],
    );
    expect(file.nightlife.map((n) => n.fsq_id)).toEqual(["n1"]);
  });
});
