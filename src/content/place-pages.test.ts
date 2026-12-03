/**
 * Gate of the place pages (/destinos/<cidade>/<id>, design approved on 02/12/2026) and of the facts that
 * expire (`validoAte` in the sources, `revisarEm` in a draft's skip): a page only exists with a reviewed
 * photo, a reviewed draft, at least one guide citing the place and its own text; an expired fact fails here.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS } from "../data/destinations";
import { PlaceDraft } from "../data/schemas";
import { loadDestination } from "../prototype/data";
import { photoOf, placeById } from "../prototype/engine";
import { destinationData } from "../prototype/registry";
import { plainText } from "./markdown";
import { ALL_CONTENT_PAGES as CONTENT_PAGES, CITY_HUBS, guidesCiting, PLACE_PAGES } from "./pages";
import { PlacePage } from "./schema";

const MIN_WORDS = 250;
const MAX_WORDS = 650;
const FORBIDDEN = /\b(paraíso|paradisíac\w*|imperdíve(l|is)|vale a pena conhecer|de tirar o fôlego|encantador\w*|o melhor de todos)\b/i;
const PRICE = /R\$\s?\d/;
const PHONE = /\(?\b\d{2}\)?\s?\d{4,5}-\d{4}\b/;
const OPENING = /\b(abre|fecha|funciona)\s+(às|das|de)\s+\d/i;
const TODAY = new Date().toISOString().slice(0, 10);

const body = (p: PlacePage) => [plainText(p.intro), ...p.secoes.map((x) => plainText(x.md))].join(" ");
const wordCount = (p: PlacePage) => body(p).split(/\s+/).filter(Boolean).length;
const trigrams = (s: string) => {
  const w = s.toLowerCase().split(/\W+/).filter(Boolean);
  return new Set(w.slice(2).map((_, i) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`));
};

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
});

describe("place pages (content/lugares)", () => {
  it("every file in content/lugares is published through pages.ts and matches its path", () => {
    const root = join("content", "lugares");
    const files = existsSync(root) ? readdirSync(root).flatMap((dir) => readdirSync(join(root, dir)).map((f) => join(root, dir, f))) : [];
    expect(files.length).toBe(PLACE_PAGES.length);
    for (const f of files) {
      const page = PlacePage.parse(JSON.parse(readFileSync(f, "utf8")));
      expect(f).toBe(join(root, page.destino, `${page.id}.json`));
    }
  });

  for (const page of PLACE_PAGES) {
    describe(`${page.destino}/${page.id}`, () => {
      it("is a beach, trail or attraction we show, with a reviewed photo and a guide that cites it", () => {
        const place = placeById(page.destino, page.id);
        expect(place, "lugar fora dos dados visíveis (skip ou removido)").not.toBeNull();
        expect(["beach", "trail", "attraction"]).toContain(place!.kind);
        expect(photoOf(page.destino, page.id), "sem foto revisada: melhor sem página").not.toBeNull();
        expect(destinationData(page.destino).drafts.get(page.id), "sem rascunho revisado").toBeDefined();
        expect(guidesCiting(page.destino, page.id).length).toBeGreaterThan(0);
      });

      it("has its own text: enough words, no price, phone, opening time or empty superlative", () => {
        const all = [page.title, page.description, page.h1, body(page)].join(" ");
        const n = wordCount(page);
        expect(n).toBeGreaterThanOrEqual(MIN_WORDS);
        expect(n).toBeLessThanOrEqual(MAX_WORDS);
        expect(all).not.toMatch(FORBIDDEN);
        expect(all).not.toMatch(PRICE);
        expect(all).not.toMatch(PHONE);
        expect(all).not.toMatch(OPENING);
      });
    });
  }

  it("never takes a guide's URL, and every query (guides and places) is unique", () => {
    for (const p of PLACE_PAGES) expect(CONTENT_PAGES.some((g) => g.destino === p.destino && g.pagina === p.id)).toBe(false);
    const queries = [...CONTENT_PAGES.map((g) => g.queryAlvo), ...PLACE_PAGES.map((p) => p.queryAlvo)];
    expect(new Set(queries).size).toBe(queries.length);
  });

  it("pages do not read as a template with the name swapped (shared trigrams under 25%)", () => {
    for (const a of PLACE_PAGES)
      for (const b of PLACE_PAGES) {
        if (a === b) continue;
        const ta = trigrams(body(a));
        const tb = trigrams(body(b));
        const shared = [...ta].filter((t) => tb.has(t)).length / Math.min(ta.size, tb.size);
        expect(shared, `${a.id} × ${b.id}`).toBeLessThan(0.25);
      }
  });
});

describe("facts with an expiry date", () => {
  it("no source of a guide, hub or place page is past its validoAte (revisar o fato)", () => {
    const sources = [
      ...CONTENT_PAGES.flatMap((p) => p.fontes.map((f) => ({ where: `${p.destino}/${p.pagina}`, f }))),
      ...CITY_HUBS.flatMap((h) => h.fontes.map((f) => ({ where: `hub ${h.destino}`, f }))),
      ...PLACE_PAGES.flatMap((p) => p.fontes.map((f) => ({ where: `${p.destino}/${p.id}`, f }))),
    ];
    const expired = sources.filter(({ f }) => f.validoAte && f.validoAte < TODAY).map(({ where, f }) => `${where}: "${f.nome}" venceu em ${f.validoAte}`);
    expect(expired).toEqual([]);
  });

  it("no temporary closure (draft skip.revisarEm) is past its review date (conferir se reabriu)", () => {
    const due: string[] = [];
    for (const id of DESTINATION_IDS) {
      const dir = join(DESTINATIONS[id].dataDir, "drafts");
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((x) => x.endsWith(".json"))) {
        const raw = JSON.parse(readFileSync(join(dir, f), "utf8"));
        const list: unknown[] = Array.isArray(raw) ? raw : (raw.drafts ?? []);
        for (const d of list.map((x) => PlaceDraft.parse(x))) if (d.skip?.revisarEm && d.skip.revisarEm < TODAY) due.push(`${id}/${d.id}: ${d.skip.reason}`);
      }
    }
    expect(due).toEqual([]);
  });
});

