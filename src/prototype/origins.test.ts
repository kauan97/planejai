import { describe, expect, it } from "vitest";
import { RUNTIME_ORIGINS } from "./runtime/manifest";
import { readFileSync } from "node:fs";
import { normalizeName, normalizeOriginId, originById, originShardKey, registerOriginIndex, searchOrigins, shardsAround, type OriginIndex } from "./origins";

registerOriginIndex(JSON.parse(readFileSync(`public${RUNTIME_ORIGINS.index}`, "utf8")) as OriginIndex);
const names = (q: string) => searchOrigins(q).map((h) => `${h.name}, ${h.region}`);

describe("origin search", () => {
  it("ignores accents and case", () => {
    expect(normalizeName("  São José ")).toBe("sao jose");
    expect(names("SAO JOSE")[0]).toBe("São José, SC");
  });

  it("matches the start of each word and puts names that start with the query first", () => {
    expect(names("lag")[0]).toBe("Lages, SC");
    expect(names("s jose do rio")).toContain("São José do Rio Preto, SP");
    expect(names("bal camb")[0]).toBe("Balneário Camboriú, SC");
  });

  it("narrows by UF and ranks by population", () => {
    expect(names("sao jose sp").every((n) => n.endsWith(", SP"))).toBe(true);
    expect(names("florianopolis")[0]).toBe("Florianópolis, SC");
  });

  it("finds the foreign cities and returns nothing for nonsense", () => {
    expect(names("buenos")).toContain("Buenos Aires, Argentina");
    expect(searchOrigins("zzzz")).toEqual([]);
    expect(searchOrigins("")).toEqual([]);
  });
});

describe("origin ids", () => {
  it("maps the old slugs and rejects malformed values", () => {
    expect(normalizeOriginId("porto-alegre")).toBe("4314902");
    expect(normalizeOriginId("4209300")).toBe("4209300");
    expect(normalizeOriginId("123")).toBe("3550308");
    expect(normalizeOriginId(undefined)).toBe("3550308");
  });

  it("shards by IBGE state prefix, and every old slug still resolves", () => {
    expect(originShardKey("4209300")).toBe("42");
    expect(originShardKey("ext-santiago")).toBe("ext");
    for (const slug of ["sao-paulo", "curitiba", "manaus", "buenos-aires"]) expect(originById(normalizeOriginId(slug))).not.toBeNull();
  });

  it("geolocation looks only at the states around the point", () => {
    const around = shardsAround(-27.6, -48.5); // Florianópolis
    expect(around).toContain("42");
    expect(around).not.toContain("13"); // Amazonas
  });
});
