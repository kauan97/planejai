import { describe, expect, it } from "vitest";
import { ptHash } from "../../prototype/runtime";
import { merge, todo } from "./spanish";

const src = {
  drafts: { praia: { of: ptHash("Praia calma.", null), why: "Praia calma.", description: null } },
  cuisine: { casa: { of: ptHash("Frutos do mar."), why: "Frutos do mar." } },
  names: {},
};
const empty = { drafts: {}, cuisine: {}, names: {} };

describe("data:es (stage E2)", () => {
  it("lists what has no Spanish, or Spanish of an older Portuguese", () => {
    expect(Object.keys(todo(src, empty).drafts)).toEqual(["praia"]);
    const current = { ...empty, drafts: { praia: { of: "00000000", why: "Playa tranquila.", description: null } } };
    expect(Object.keys(todo(src, current).drafts)).toEqual(["praia"]);
    const fresh = { ...empty, drafts: { praia: { of: src.drafts.praia.of, why: "Playa tranquila.", description: null } } };
    expect(todo(src, fresh).drafts).toEqual({});
  });

  it("merges only translations of today's Portuguese and refuses the rest", () => {
    const done = {
      drafts: { praia: { of: src.drafts.praia.of, why: "Playa tranquila.", description: null }, sumiu: { of: "12345678", why: "Ya no está.", description: null } },
      cuisine: { casa: { of: "ffffffff", why: "Mariscos." } },
      names: {},
    };
    const { file, refused } = merge(src, empty, done);
    expect(file.drafts).toEqual({ praia: done.drafts.praia });
    expect(file.cuisine).toEqual({});
    expect(refused).toEqual(["drafts/sumiu", "cuisine/casa"]);
  });

  it("the hash follows the Portuguese text, so a changed source makes its Spanish stale", () => {
    expect(ptHash("Praia calma.", null)).toBe(ptHash("Praia calma.", ""));
    expect(ptHash("Praia calma.", null)).not.toBe(ptHash("Praia agitada.", null));
  });
});
