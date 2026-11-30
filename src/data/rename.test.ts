import { describe, expect, it } from "vitest";
import { assignSlugs } from "./import/slugs";
import { renameInJson, renameIssues } from "./rename";

const renames = new Map([["ponto-de-vista", "mirante-da-barra-da-lagoa-sul"]]);

describe("renameInJson", () => {
  it("renames id fields and keys, never free text", () => {
    const data = {
      "ponto-de-vista": { file: "a.jpg" },
      items: [{ id: "ponto-de-vista", name: "Ponto de Vista", description: "ponto-de-vista" }, { id: "outro" }],
    };
    expect(renameInJson(data, renames)).toEqual({
      "mirante-da-barra-da-lagoa-sul": { file: "a.jpg" },
      items: [{ id: "mirante-da-barra-da-lagoa-sul", name: "Ponto de Vista", description: "ponto-de-vista" }, { id: "outro" }],
    });
  });
});

describe("renameIssues", () => {
  const ids = { places: { "node/1": "ponto-de-vista", "node/2": "praia-do-campeche" }, neighborhoods: {} };

  it("accepts a valid rename", () => {
    expect(renameIssues(ids, [], renames)).toEqual([]);
  });

  it("rejects unknown, invalid, taken and reserved slugs", () => {
    expect(renameIssues(ids, [], new Map([["nao-existe", "x"]]))).toContain("nao-existe: não existe em ids.json");
    expect(renameIssues(ids, [], new Map([["ponto-de-vista", "Mirante Sul"]]))[0]).toMatch(/slug inválido/);
    expect(renameIssues(ids, [], new Map([["ponto-de-vista", "praia-do-campeche"]]))).toContain("praia-do-campeche: já está em uso ou reservado");
    const log = [{ from: "mirante-antigo", to: "ponto-de-vista", at: "2026-11-09" }];
    expect(renameIssues(ids, log, new Map([["ponto-de-vista", "mirante-antigo"]]))).toContain("mirante-antigo: já está em uso ou reservado");
  });
});

describe("assignSlugs with reserved slugs", () => {
  it("never gives a renamed-away slug to a new place", () => {
    const { slugs } = assignSlugs([{ refs: ["node/9"], name: "Ponto de Vista", qualifier: "Barra da Lagoa" }], {}, ["ponto-de-vista"]);
    expect(slugs[0]).toBe("ponto-de-vista-barra-da-lagoa");
  });
});
