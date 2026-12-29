/**
 * Quality gate of the public content pages (design of 01/12/2026). A page that fails is not published:
 * no thin page, no generic AI prose, no typed price or phone, only places we have, sources with dates.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, DESTINATIONS, type DestinationId } from "../data/destinations";
import { loadDestination, loadOrigins } from "../prototype/data";
import { buildItinerary, buildVersions, photoOf, placeById, regionLabelOf } from "../prototype/engine";
import { DEFAULTS } from "../prototype/query";
import { destinationData } from "../prototype/registry";
import { plainText } from "./markdown";
import { areaName, ALL_CONTENT_PAGES as CONTENT_PAGES, CITY_COVERS, guideKind, PLACE_PAGES } from "./pages";
import { ContentPage, STATE_ID } from "./schema";

const MIN_WORDS = 350;
/** Generic travel-copy words (they fit any city) and claims we cannot back. */
const FORBIDDEN = /\b(paraíso|paradisíac\w*|imperdíve(l|is)|vale a pena conhecer|de tirar o fôlego|encantador\w*|o melhor de todos)\b/i;
/** Prices, phones and opening times are never typed in the text: "confira no site oficial". */
const PRICE = /R\$\s?\d/;
/**
 * A fine set by law is not a price (tech lead, 21/12/2026): "multa de R$ 500" may stay when the page cites the law in
 * an official source. Any other amount, or a page without such a source, still fails.
 */
const FINE_AMOUNT = /(multa|infração)[^.;\n]{0,60}?R\$\s?\d[\d.,]*/gi;
const OFFICIAL_SOURCE = /(\.gov\.br|\.leg\.br|diariomunicipal\.sc\.gov\.br|legisweb\.com\.br)/;
const withoutLegalFines = (page: ContentPage, s: string) => {
  if (!page.fontes.some((f) => OFFICIAL_SOURCE.test(f.url))) return s;
  let out = s;
  // Each match drops one amount; repeat so "multa de R$ 500 e R$ 1.000" loses both.
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = out.replace(FINE_AMOUNT, (m) => m.replace(/R\$\s?\d[\d.,]*/g, "[multa]"));
    out = out.replace(/\[multa\]([^.;\n]{0,30}?)R\$\s?\d[\d.,]*/g, "[multa]$1[multa]");
  }
  return out;
};
const PHONE = /\(?\b\d{2}\)?\s?\d{4,5}-\d{4}\b/;
const OPENING = /\b(abre|fecha|funciona)\s+(às|das|de)\s+\d/i;

const words = (p: ContentPage) =>
  p.blocos
    .flatMap((b) => (b.tipo === "texto" ? [plainText(b.md)] : b.tipo === "dicas" ? b.itens : (b.tipo === "lugares" || b.tipo === "clima" || b.tipo === "roteiro" || b.tipo === "feriados") && b.intro ? [plainText(b.intro)] : []))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean);
const text = (p: ContentPage) => [p.title, p.description, p.h1, ...(p.resumo ?? []), ...words(p)].join(" ");
const trigrams = (s: string) => {
  const w = s.toLowerCase().split(/\W+/).filter(Boolean);
  return new Set(w.slice(2).map((_, i) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`));
};

beforeAll(async () => {
  // City pages, plus every city a state page lists places from.
  const cities = new Set<DestinationId>();
  for (const p of CONTENT_PAGES) {
    if (p.destino !== STATE_ID) cities.add(p.destino);
    for (const b of p.blocos) if (b.tipo === "lugares" && b.destino) cities.add(b.destino);
  }
  for (const id of cities) await loadDestination(id);
  if (CONTENT_PAGES.some((p) => p.blocos.some((b) => b.tipo === "roteiro"))) await loadOrigins();
});

describe("content pages: quality gate", () => {
  it("the 'Em 30 segundos' summary is its own: not the description, not a line swapped between cities (seo-critic, 06/12/2026)", () => {
    const seen = new Map<string, string>();
    for (const p of CONTENT_PAGES) {
      for (const line of p.resumo ?? []) {
        expect(line).not.toBe(p.description);
        const key = line.toLowerCase().replaceAll(areaName(p.destino).toLowerCase(), "<cidade>");
        const other = seen.get(key);
        if (other && other !== p.destino) throw new Error(`Resumo repetido entre ${other} e ${p.destino}: "${line}"`);
        seen.set(key, p.destino);
      }
    }
  });

  it("covers of the /destinos showcase: a place with a photo, never twice in a city nor the city's own cover", async () => {
    const seen = new Map<string, string>();
    for (const [destino, id] of Object.entries(CITY_COVERS)) {
      await loadDestination(destino as DestinationId);
      expect(photoOf(destino as DestinationId, id!), `capa da cidade ${destino}: ${id}`).toBeTruthy();
      seen.set(`${destino}/${id}`, "capa da cidade");
    }
    for (const p of CONTENT_PAGES) {
      if (!p.capa) continue;
      expect(p.destino, `${p.pagina}: guia de SC sem cidade para a capa`).not.toBe(STATE_ID);
      const d = p.destino as DestinationId;
      await loadDestination(d);
      expect(photoOf(d, p.capa), `${p.destino}/${p.pagina}: capa ${p.capa} sem foto`).toBeTruthy();
      const key = `${d}/${p.capa}`;
      expect(seen.get(key), `${p.destino}/${p.pagina}: capa ${p.capa} repetida`).toBeUndefined();
      seen.set(key, p.pagina);
    }
    // Every guide gets a real badge (a guide falling to the generic "Guia" needs its kind in guideKind).
    for (const p of CONTENT_PAGES) expect(guideKind(p).label, p.pagina).not.toBe("Guia");
  });

  it("queued guide kinds from the Jan–Feb 2027 pauta get their own badge", () => {
    expect(guideKind({ pagina: "fevereiro" }).label).toBe("Fevereiro");
    expect(guideKind({ pagina: "marco" }).label).toBe("Março");
    expect(guideKind({ pagina: "saindo-de-florianopolis" }).label).toBe("Saindo de Florianópolis");
    expect(guideKind({ pagina: "saindo-de-balneario-camboriu" }).label).toBe("Saindo de Balneário Camboriú");
  });

  it("every file in content/ is published through pages.ts and matches its path", () => {
    // content/hubs holds the hub texts (CityHubContent), checked below.
    const files = readdirSync("content").filter((dir) => dir !== "hubs" && dir !== "lugares").flatMap((dir) => readdirSync(join("content", dir)).map((f) => join("content", dir, f)));
    expect(files.length).toBe(CONTENT_PAGES.length);
    for (const f of files) {
      const page = ContentPage.parse(JSON.parse(readFileSync(f, "utf8")));
      expect(f).toBe(join("content", page.destino, `${page.pagina}.json`));
    }
  });

  it("lets a fine set by law through, only with an official source, and nothing else", () => {
    const withLaw = { fontes: [{ nome: "CTB", url: "https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm", consultadoEm: "2026-12-21" }] } as unknown as ContentPage;
    const noLaw = { fontes: [{ nome: "Jornal", url: "https://www.nsctotal.com.br/x", consultadoEm: "2026-12-21" }] } as unknown as ContentPage;
    expect(withoutLegalFines(withLaw, "Infração grave: R$ 195,23 e 5 pontos.")).not.toMatch(PRICE);
    expect(withoutLegalFines(withLaw, "Advertência, depois multa de R$ 500 e de R$ 1.000.")).not.toMatch(PRICE);
    expect(withoutLegalFines(withLaw, "O estacionamento custa R$ 30.")).toMatch(PRICE);
    expect(withoutLegalFines(withLaw, "Sem multa. O passeio custa R$ 80.")).toMatch(PRICE);
    expect(withoutLegalFines(noLaw, "Multa de R$ 700.")).toMatch(PRICE);
  });

  for (const page of CONTENT_PAGES) {
    describe(`${page.destino}/${page.pagina}`, () => {
      it(`has at least ${MIN_WORDS} words of its own text`, () => expect(words(page).length).toBeGreaterThanOrEqual(MIN_WORDS));

      it("has no generic phrases, typed prices, phones or opening times", () => {
        const all = text(page);
        expect(all).not.toMatch(FORBIDDEN);
        expect(withoutLegalFines(page, all)).not.toMatch(PRICE);
        expect(all).not.toMatch(PHONE);
        expect(all).not.toMatch(OPENING);
      });

      it("only puts ticket buttons for sights of the city that have a seller", () => {
        for (const id of page.blocos.flatMap((b) => (b.tipo === "texto" ? (b.ingressos ?? []) : []))) {
          expect(page.destino, "ingressos só em página de cidade").not.toBe(STATE_ID);
          expect(placeById(page.destino as DestinationId, id)?.tags["roteirosc:tickets"], id).toBeTruthy();
        }
      });

      it("only lists places we have, visible and reviewed, without hours or prices in their reason", () => {
        for (const [dest, id] of page.blocos.flatMap((b) => (b.tipo === "lugares" ? b.ids.map((id) => [(b.destino ?? page.destino) as DestinationId, id] as const) : []))) {
          expect(dest, `${id}: página de estado precisa do destino no bloco`).not.toBe(STATE_ID);
          const data = destinationData(dest);
          const place = placeById(dest, id);
          expect(place, id).toBeTruthy();
          const draft = data.drafts.get(id);
          expect(draft, `${id}: sem rascunho revisado`).toBeTruthy();
          const reason = draft?.description ?? draft?.why_templates[0] ?? "";
          expect(reason, id).not.toMatch(PRICE);
          expect(reason, id).not.toMatch(/\b\d{1,2}h\d{0,2}\b.*\b(às|a)\b.*\d{1,2}h/);
        }
      });

      it("climate tables use a region of the destination with 12 months of data", () => {
        if (page.destino === STATE_ID) return expect(page.blocos.some((b) => b.tipo === "clima" || b.tipo === "roteiro")).toBe(false);
        const data = destinationData(page.destino);
        for (const b of page.blocos) {
          if (b.tipo !== "clima") continue;
          const region = b.regiao ?? ("centro" in DESTINATIONS[page.destino].regions ? "centro" : Object.keys(DESTINATIONS[page.destino].regions)[0]);
          expect(data.climate.filter((c) => c.region === region)).toHaveLength(12);
        }
      });

      it("is about this destination: names at least 3 of its regions or places (fails the name-swap test otherwise)", () => {
        const all = text(page).toLowerCase();
        // A state page names at least 3 of the destinations we cover.
        if (page.destino === STATE_ID) return expect(DESTINATION_IDS.filter((id) => all.includes(DESTINATIONS[id].name.toLowerCase())).length).toBeGreaterThanOrEqual(3);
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

  it("'N dias' pages: the engine fills every day (2+ stops) and the longer trip is not the shorter one plus days", () => {
    const byCity = new Map<string, { dias: number; ids: string[] }[]>();
    for (const page of CONTENT_PAGES)
      for (const b of page.blocos) {
        if (b.tipo !== "roteiro") continue;
        const destino = page.destino as DestinationId;
        const group = b.perfil === "familia" ? { adultos: 2, criancas: [6, 9] } : b.perfil === "amigos" ? { adultos: 4, criancas: [] } : { adultos: 2, criancas: [] };
        const trip = { ...DEFAULTS, destino, de: DESTINATIONS[destino].ibge[0]!, dias: b.dias, mes: b.mes, ...group };
        const it = buildItinerary(trip, buildVersions(trip)[0]!);
        expect(it.days, page.pagina).toHaveLength(b.dias);
        for (const d of it.days) expect(d.stops.length, `${page.pagina} dia ${d.number}`).toBeGreaterThanOrEqual(2);
        byCity.set(destino, [...(byCity.get(destino) ?? []), { dias: b.dias, ids: it.days.flatMap((d) => d.stops.map((s) => s.place.id)) }]);
      }
    for (const trips of byCity.values())
      for (const a of trips)
        for (const b of trips) {
          if (a.dias >= b.dias) continue;
          const shared = a.ids.filter((id) => b.ids.includes(id)).length;
          expect(shared / a.ids.length, `${a.dias} × ${b.dias} dias`).toBeLessThanOrEqual(0.6);
        }
  });

  it("each page answers its own query (queryAlvo unique) and lives at a unique URL", () => {
    expect(new Set(CONTENT_PAGES.map((p) => p.queryAlvo)).size).toBe(CONTENT_PAGES.length);
    expect(new Set(CONTENT_PAGES.map((p) => `${p.destino}/${p.pagina}`)).size).toBe(CONTENT_PAGES.length);
  });

  it("pages of the same type for different cities are not the same text with another name (trigram overlap < 60%)", () => {
    for (const a of CONTENT_PAGES)
      for (const b of CONTENT_PAGES) {
        if (a === b || a.tipo !== b.tipo || a.destino === b.destino) continue;
        const strip = (p: ContentPage) => text(p).replaceAll(areaName(p.destino), "CIDADE");
        const ta = trigrams(strip(a));
        const tb = trigrams(strip(b));
        const shared = [...ta].filter((g) => tb.has(g)).length;
        expect(shared / Math.min(ta.size, tb.size), `${a.pagina} × ${b.pagina}`).toBeLessThan(0.6);
      }
  }, 20_000); // compares every pair of guides: grows with the queue, and a timeout would block the daily release
});

describe("city hub texts (content/hubs)", () => {
  it("one per hub city, valid, with its own intro and existing guides to start with", async () => {
    const { CITY_HUBS, hubCities } = await import("./pages");
    const hubs = hubCities().map((h) => h.destino);
    expect(CITY_HUBS.map((h) => h.destino).sort()).toEqual([...hubs].sort());
    for (const h of CITY_HUBS) {
      const pages = hubCities().find((c) => c.destino === h.destino)!.pages.map((p) => p.pagina);
      for (const slug of h.comecar) expect(pages).toContain(slug);
    }
    // No template with the names swapped: intros share little vocabulary.
    const words = (t: string) => new Set(t.toLowerCase().match(/[a-zà-ú]{5,}/g));
    for (const a of CITY_HUBS) for (const b of CITY_HUBS) {
      if (a === b) continue;
      const wa = words(a.intro), wb = words(b.intro);
      const shared = [...wa].filter((w) => wb.has(w)).length / Math.min(wa.size, wb.size);
      expect(shared).toBeLessThan(0.4);
    }
  });
});

const TODAY = new Date().toISOString().slice(0, 10);

describe("internal links follow the queue", () => {
  it("a guide only links to guides and hubs already live on its own publish date (no 404 in between)", () => {
    const live = (path: string, day: string): boolean => {
      const [, , destino, pagina] = path.split("/");
      if (pagina && PLACE_PAGES.some((p) => p.destino === destino && p.id === pagina)) return true; // place pages are not queued
      if (pagina) return CONTENT_PAGES.some((p) => p.destino === destino && p.pagina === pagina && p.publicadoEm <= day);
      // A hub /destinos/<cidade> is live once the city has 5 guides published (HUB_MIN_PAGES).
      return CONTENT_PAGES.filter((p) => p.destino === destino && p.publicadoEm <= day).length >= 5;
    };
    const broken: string[] = [];
    for (const page of CONTENT_PAGES) {
      const text = JSON.stringify(page.blocos);
      for (const m of text.matchAll(/\]\((\/destinos\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)\)/g)) {
        const target = m[1]!;
        // What matters is the queue ahead: from the later of today and the guide's own date.
        const from = page.publicadoEm > TODAY ? page.publicadoEm : TODAY;
        if (!live(target, from)) broken.push(`${page.destino}/${page.pagina} (${page.publicadoEm}) → ${target}`);
      }
    }
    expect(broken, "link para guia ou hub que ainda não estará no ar na data deste guia: tire o link ou mova a data").toEqual([]);
  });
});
