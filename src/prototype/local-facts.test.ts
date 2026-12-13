import { describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { destinationData } from "./registry";
import { LOCAL_FACTS } from "./local-facts";
import { TEXT } from "./text";

describe("local facts are per destination", () => {
  it.each(DESTINATION_IDS)("every id in %s exists in that destination's data", (id) => {
    const known = new Set(Object.values(destinationData(id).places).flat().map((p) => p.id));
    const F = LOCAL_FACTS[id];
    for (const placeId of [...Object.keys(F.beachAccess), ...F.naturism, ...F.crowded, ...F.rough, ...F.noSunset, ...(F.seasonSpots?.ids ?? [])]) expect(known.has(placeId), `${id}: ${placeId}`).toBe(true);
  });

  it("does not leak the island's naturism beach to Bombinhas (same id, different beach)", () => {
    expect(LOCAL_FACTS.florianopolis.naturism.has("praia-da-galheta")).toBe(true);
    expect(LOCAL_FACTS.bombinhas.naturism.has("praia-da-galheta")).toBe(false);
  });

  it("has an access note in every language for every access fact", () => {
    for (const id of DESTINATION_IDS)
      for (const placeId of Object.keys(LOCAL_FACTS[id].beachAccess))
        for (const lang of ["pt", "es"] as const) expect(TEXT[lang].beachAccess[id]?.[placeId], `${lang} ${id} ${placeId}`).toBeTruthy();
  });
});
