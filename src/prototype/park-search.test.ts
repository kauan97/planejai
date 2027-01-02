import { beforeAll, describe, expect, it } from "vitest";
import { loadDestination } from "./data";
import { catalogOf, type CatalogEntry } from "./engine";
import { matchesParkWord, parkSuggestions } from "./park-search";
import { validTickets } from "./ticket-list";
import { placeTicket } from "./tickets";

const CITIES = ["balneario-camboriu", "blumenau", "florianopolis"] as const;
beforeAll(() => {
  for (const city of CITIES) loadDestination(city);
});
const bc = () => catalogOf("balneario-camboriu");
const entry = (o: Partial<CatalogEntry>): CatalogEntry => ({ id: "x", name: "X", kind: "attraction", region: null, geo: { lat: -27, lng: -48 }, tags: { tourism: "theme_park" }, ...o }) as CatalogEntry;

describe("parks in the must-see search", () => {
  it("finds Beto Carrero World and the aquarium by what they are", () => {
    const found = (w: string) => bc().filter((e) => matchesParkWord(e, w)).map((e) => e.id);
    for (const w of ["parque", "parques", "tematico"]) expect(found(w)).toContain("beto-carrero-world");
    expect(found("parque")).toContain("oceanic-aquarium");
    expect(found("aquario")).toEqual(["oceanic-aquarium"]);
    expect(found("acuario")).toEqual(["oceanic-aquarium"]);
    expect(found("zoologico")).toEqual(["zoo-balneario-camboriu"]);
    expect(found("par")).toEqual([]);
  });
  it("suggests them in one tap, the well-known first, never an avoided or search-only one", () => {
    expect(parkSuggestions(bc())[0]?.id).toBe("beto-carrero-world");
    expect(parkSuggestions(bc()).length).toBeLessThanOrEqual(3);
    expect(parkSuggestions([entry({ source: "overture" }), entry({ tags: { tourism: "theme_park", "roteirosc:rep": "avoid" } }), entry({ tags: { leisure: "park" } })])).toEqual([]);
    expect(parkSuggestions(catalogOf("florianopolis"))).toEqual([]);
  });
  it("every place whose ticket can go to the PDF answers at /i/<id>", () => {
    const ids = new Set(validTickets().map((t) => t.id));
    for (const city of ["balneario-camboriu", "blumenau"] as const)
      for (const e of catalogOf(city)) if (placeTicket(e.tags)) expect(ids, e.id).toContain(e.id);
  });
});
