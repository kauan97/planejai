import { describe, expect, it } from "vitest";
import { assignSlugs, slugify } from "./slugs";

describe("slugify", () => {
  it("strips accents, case and punctuation", () => {
    expect(slugify("Praia do Pântano do Sul")).toBe("praia-do-pantano-do-sul");
    expect(slugify("  Bar & Restaurante Açores (Centro) ")).toBe("bar-e-restaurante-acores-centro");
    expect(slugify("Moçambique")).toBe("mocambique");
  });

  it("returns empty for names without letters or digits", () => {
    expect(slugify("—")).toBe("");
  });
});

describe("assignSlugs", () => {
  it("uses the name, then the qualifier, then the OSM id on collisions", () => {
    const { slugs } = assignSlugs(
      [
        { refs: ["node/1"], name: "Praia do Forte", qualifier: "Jurerê" },
        { refs: ["node/2"], name: "Praia do Forte", qualifier: "Jurerê" },
        { refs: ["node/3"], name: "Praia do Forte", qualifier: "Jurerê" },
      ],
      {},
    );
    expect(slugs).toEqual(["praia-do-forte", "praia-do-forte-jurere", "praia-do-forte-3"]);
  });

  it("keeps an existing slug even when the OSM name changed", () => {
    const { slugs } = assignSlugs([{ refs: ["way/10"], name: "Praia da Joaquina (nova)" }], { "way/10": "praia-da-joaquina" });
    expect(slugs).toEqual(["praia-da-joaquina"]);
  });

  it("reuses the slug when any merged ref is known", () => {
    const { slugs, map } = assignSlugs([{ refs: ["way/1", "way/2"], name: "Trilha do Farol" }], { "way/2": "trilha-do-farol" });
    expect(slugs).toEqual(["trilha-do-farol"]);
    expect(map).toEqual({ "way/1": "trilha-do-farol", "way/2": "trilha-do-farol" });
  });

  it("never gives a new object a slug that is already published, even if it comes first", () => {
    const { slugs } = assignSlugs(
      [
        { refs: ["node/99"], name: "Praia Mole" },
        { refs: ["way/5"], name: "Praia Mole" },
      ],
      { "way/5": "praia-mole" },
    );
    expect(slugs).toEqual(["praia-mole-99", "praia-mole"]);
  });

  it("keeps mappings of objects that disappeared, so their slug is never reused", () => {
    const { slugs, map } = assignSlugs([{ refs: ["node/2"], name: "Bar do Zé" }], { "node/1": "bar-do-ze" });
    expect(slugs).toEqual(["bar-do-ze-2"]);
    expect(map["node/1"]).toBe("bar-do-ze");
  });

  it("returns the map with sorted keys (stable diffs)", () => {
    const { map } = assignSlugs([{ refs: ["way/2"], name: "B" }, { refs: ["node/1"], name: "A" }], {});
    expect(Object.keys(map)).toEqual(["node/1", "way/2"]);
  });
});
