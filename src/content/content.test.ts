/**
 * Quality gate of the public content pages (design of 01/12/2026). A page that fails is not published:
 * no thin page, no generic AI prose, no typed price or phone, only places we have, sources with dates.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATIONS, type DestinationId } from "../data/destinations";
import { loadDestination } from "../prototype/data";
import { placeById, regionLabelOf } from "../prototype/engine";
import { destinationData } from "../prototype/registry";
import { plainText } from "./markdown";
import { CONTENT_PAGES } from "./pages";
import { ContentPage } from "./schema";

const MIN_WORDS = 350;
/** Generic travel-copy words (they fit any city) and claims we cannot back. */
const FORBIDDEN = /\b(paraíso|paradisíac\w*|imperdíve(l|is)|vale a pena conhecer|de tirar o fôlego|encantador\w*|o melhor de todos)\b/i;
/** Prices, phones and opening times are never typed in the text: "confira no site oficial". */
const PRICE = /R\$\s?\d/;
const PHONE = /\(?\b\d{2}\)?\s?\d{4,5}-\d{4}\b/;
const OPENING = /\b(abre|fecha|funciona)\s+(às|das|de)\s+\d/i;

const words = (p: ContentPage) =>
  p.blocos
    .flatMap((b) => (b.tipo === "texto" ? [plainText(b.md)] : b.tipo === "dicas" ? b.itens : (b.tipo === "lugares" || b.tipo === "clima") && b.intro ? [plainText(b.intro)] : []))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
const text = (p: ContentPage) => [p.title, p.description, p.h1, ...words(p)].join(" ");
const trigrams = (s: string) => {
  const w = s.toLowerCase().split(/\W+/).filter(Boolean);
  return new Set(w.slice(2).map((_, i) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`));
};

beforeAll(async () => {
  for (const id of new Set(CONTENT_PAGES.map((p) => p.destino))) await loadDestination(id);
});

describe("content pages: quality gate", () => {
  it("every file in content/ is published through pages.ts and matches its path", () => {
    const files = readdirSync("content").flatMap((dir) => readdirSync(join("content", dir)).map((f) => join("content", dir, f)));
    expect(files.length).toBe(CONTENT_PAGES.length);
    for (const f of files) {
      const page = ContentPage.parse(JSON.parse(readFileSync(f, "utf8")));
      expect(f).toBe(join("content", page.destino, `${page.pagina}.json`));
    }
  });

  for (const page of CONTENT_PAGES) {
    describe(`${page.destino}/${page.pagina}`, () => {
      it(`has at least ${MIN_WORDS} words of its own text`, () => expect(words(page).length).toBeGreaterThanOrEqual(MIN_WORDS));

      it("has no generic phrases, typed prices, phones or opening times", () => {
        const all = text(page);
        expect(all).not.toMatch(FORBIDDEN);
        expect(all).not.toMatch(PRICE);
        expect(all).not.toMatch(PHONE);
        expect(all).not.toMatch(OPENING);
      });

      it("only lists places we have, visible and reviewed, without hours or prices in their reason", () => {
        const data = destinationData(page.destino);
        for (const id of page.blocos.flatMap((b) => (b.tipo === "lugares" ? b.ids : []))) {
          const place = placeById(page.destino, id);
          expect(place, id).toBeTruthy();
          const draft = data.drafts.get(id);
          expect(draft, `${id}: sem rascunho revisado`).toBeTruthy();
          const reason = draft?.description ?? draft?.why_templates[0] ?? "";
          expect(reason, id).not.toMatch(PRICE);
          expect(reason, id).not.toMatch(/\b\d{1,2}h\d{0,2}\b.*\b(às|a)\b.*\d{1,2}h/);
        }
      });

      it("climate tables use a region of the destination with 12 months of data", () => {
        const data = destinationData(page.destino);
        for (const b of page.blocos) {
          if (b.tipo !== "clima") continue;
          const region = b.regiao ?? ("centro" in DESTINATIONS[page.destino].regions ? "centro" : Object.keys(DESTINATIONS[page.destino].regions)[0]);
          expect(data.climate.filter((c) => c.region === region)).toHaveLength(12);
        }
      });

      it("is about this destination: names at least 3 of its regions or places (fails the name-swap test otherwise)", () => {
        const all = text(page).toLowerCase();
        const d = page.destino as DestinationId;
        const names = [
          ...Object.keys(DESTINATIONS[d].regions).map((r) => regionLabelOf(d, r)),
          ...destinationData(d).places.attraction.map((p) => p.name),
          ...destinationData(d).places.beach.map((p) => p.name),
          ...destinationData(d).places.trail.map((p) => p.name),
        ].filter((n) => n.length > 5);
        const found = new Set(names.filter((n) => all.includes(n.toLowerCase())));
        expect(found.size).toBeGreaterThanOrEqual(3);
      });
    });
  }

  it("each page answers its own query (queryAlvo unique) and lives at a unique URL", () => {
    expect(new Set(CONTENT_PAGES.map((p) => p.queryAlvo)).size).toBe(CONTENT_PAGES.length);
    expect(new Set(CONTENT_PAGES.map((p) => `${p.destino}/${p.pagina}`)).size).toBe(CONTENT_PAGES.length);
  });

  it("pages of the same type for different cities are not the same text with another name (trigram overlap < 60%)", () => {
    for (const a of CONTENT_PAGES)
      for (const b of CONTENT_PAGES) {
        if (a === b || a.tipo !== b.tipo || a.destino === b.destino) continue;
        const strip = (p: ContentPage) => text(p).replaceAll(DESTINATIONS[p.destino].name, "CIDADE");
        const ta = trigrams(strip(a));
        const tb = trigrams(strip(b));
        const shared = [...ta].filter((g) => tb.has(g)).length;
        expect(shared / Math.min(ta.size, tb.size), `${a.pagina} × ${b.pagina}`).toBeLessThan(0.6);
      }
  });
});
