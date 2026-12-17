/**
 * Launch guard (indexing on since 03/12/2026): the sitemap lists only real public pages, never a tool
 * screen; every content page is in it; hreflang pairs point to each other; titles and descriptions are not
 * repeated (each page answers its own search). The rendered check (200, canonical, robots) is done against
 * `npm run preview` before a deploy (see docs/CONTEXTO.md).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALL_CONTENT_PAGES, CITY_HUBS, CONTENT_PAGES, contentPath, HUB_MIN_PAGES, hubCities, hubPath, PLACE_PAGES, placePagePath } from "@/content/pages";
import robots, { TOOL_DISALLOW } from "./robots";
import { LANG_PAIRS, publicRobots, SITE, toolRobots } from "./site";
import sitemap from "./sitemap";

const entries = sitemap();
const urls = entries.map((e) => e.url.slice(SITE.url.length) || "/");
const TOOL = /^\/(es\/)?(planejar\/|roteiro|viagens|r|lp|api)(\/|$)/;

describe("launch: indexing and sitemap", () => {
  it("indexing is on and public pages are index, follow; tool screens stay noindex, follow", () => {
    expect(SITE.indexable).toBe(true);
    expect(publicRobots).toEqual({ index: true, follow: true });
    expect(toolRobots).toEqual({ index: false, follow: true });
  });

  it("robots.txt blocks only tool screens, never a public page, and points to the sitemap", () => {
    const r = robots();
    expect(r.sitemap).toBe(`${SITE.url}/sitemap.xml`);
    // Google matches Disallow as a path prefix (query string included).
    const blocked = (u: string) => TOOL_DISALLOW.some((p) => u.startsWith(p));
    expect(urls.filter(blocked)).toEqual([]);
    for (const u of ["/", "/es", "/planejar", "/es/planejar", "/destinos", "/?utm_source=ig"]) expect(blocked(u), u).toBe(false);
    for (const u of ["/planejar/sugestoes?ida=noite", "/planejar?destino=urubici", "/roteiro?versao=sossego", "/es/roteiro?x=1", "/r?destino=x", "/r/abc123", "/viagens", "/avaliar"])
      expect(blocked(u), u).toBe(true);
  });

  it("the sitemap has unique, absolute URLs on the domain, with no tool screen or query string", () => {
    expect(new Set(urls).size).toBe(urls.length);
    for (const e of entries) expect(e.url.startsWith(SITE.url)).toBe(true);
    expect(urls.filter((u) => TOOL.test(u) || u.includes("?"))).toEqual([]);
    // /creditos is noindex since 06/12/2026 (no search of its own).
    expect(urls.filter((u) => /\/creditos$/.test(u))).toEqual([]);
  });

  it("every guide, hub and place page is in the sitemap, with a real date (YYYY-MM-DD, not in the future)", () => {
    const expected = ["/", "/es", "/destinos", ...hubCities().map((h) => hubPath(h.destino)), ...CONTENT_PAGES.map(contentPath), ...PLACE_PAGES.map(placePagePath)];
    expect(expected.filter((u) => !urls.includes(u))).toEqual([]);
    const today = new Date().toISOString().slice(0, 10);
    for (const e of entries) {
      expect(String(e.lastModified)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(String(e.lastModified) <= today, e.url).toBe(true);
    }
  });

  it("hreflang: both pages of a pair are listed and point to each other (guides have none)", () => {
    for (const { pt, es } of Object.values(LANG_PAIRS)) {
      for (const path of [pt, es]) {
        const e = entries.find((x) => x.url === `${SITE.url}${path === "/" ? "/" : path}`);
        expect(e, path).toBeDefined();
        expect(e!.alternates?.languages).toEqual({ "pt-BR": `${SITE.url}${pt}`, es: `${SITE.url}${es}`, "x-default": `${SITE.url}${pt}` });
      }
    }
    for (const p of CONTENT_PAGES) expect(entries.find((e) => e.url === `${SITE.url}${contentPath(p)}`)?.alternates).toBeUndefined();
  });

  it("no two public pages share a title or a description", () => {
    const pages = [...CONTENT_PAGES, ...PLACE_PAGES, ...CITY_HUBS];
    const titles = pages.map((p) => p.title.toLowerCase());
    const descriptions = pages.map((p) => p.description.toLowerCase());
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
    expect(descriptions.filter((d, i) => descriptions.indexOf(d) !== i)).toEqual([]);
  });
});

/**
 * SEO guardrails (asked by the tech lead on 03/12/2026: "me avise antes de prejudicar o SEO"). Each failure
 * says what would hurt and how to do it safely. `npm run seo:snapshot` records what is live after a deploy.
 */
const SNAPSHOT = "src/app/seo-published.json";
type Snapshot = { gravadoEm: string; paginas: Record<string, string> };
/** Title of every live page with its own content (guides, hubs, place pages), by path. */
const liveTitles = (): Record<string, string> =>
  Object.fromEntries([
    ...CONTENT_PAGES.map((p) => [contentPath(p), p.title]),
    ...hubCities().map((h) => [hubPath(h.destino), CITY_HUBS.find((c) => c.destino === h.destino)?.title ?? ""]),
    ...PLACE_PAGES.map((p) => [placePagePath(p), p.title]),
  ]);
/** The day a launch-era guide went live counts toward its ISO week (Monday start). */
const weekOf = (day: string) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const LAUNCH = "2026-12-03";
/**
 * Cadence (seo-critic, 09/12/2026): at most 3 new guides per ISO week, except a city's launch batch.
 * A guide is a launch guide when it is among the first HUB_MIN_PAGES guides of its city (a city with no
 * guide yet gets its hub in one or two weeks). Per week: at most 3 regular guides, launch guides of a
 * single city, and at most 5 new guides in all. Google punishes templated pages made at scale, not
 * frequency; the batch is only fine because each guide carries its own city data.
 */
const MAX_GUIDES_PER_WEEK = 3;
const MAX_WITH_LAUNCH = 5;

describe("SEO guardrails", () => {
  if (process.env.SEO_SNAPSHOT === "1") {
    it("records the live pages (npm run seo:snapshot, right after a deploy)", () => {
      const snap: Snapshot = { gravadoEm: new Date().toISOString().slice(0, 10), paginas: Object.fromEntries(urls.map((u) => [u, liveTitles()[u] ?? ""])) };
      writeFileSync(SNAPSHOT, `${JSON.stringify(snap, null, 2)}\n`);
    });
    return;
  }
  const snap: Snapshot | null = existsSync(SNAPSHOT) ? JSON.parse(readFileSync(SNAPSHOT, "utf8")) : null;

  it("no page that Google already knows disappears (a removed or renamed URL loses its ranking)", () => {
    const gone = Object.keys(snap?.paginas ?? {}).filter((u) => !urls.includes(u));
    expect(
      gone,
      "ALERTA SEO: estas páginas já publicadas sumiram do site. Mudar ou remover URL indexada joga fora o histórico dela. Se for de propósito, crie um 301 para a página nova (next.config.ts ou npm run data:rename) e só então tire a URL de src/app/seo-published.json.",
    ).toEqual([]);
  });

  it("the title of a live page does not change by accident (each change makes Google re-evaluate it)", () => {
    const titles = liveTitles();
    const changed = Object.entries(snap?.paginas ?? {}).filter(([u, t]) => t && titles[u] !== undefined && titles[u] !== t).map(([u, t]) => `${u}: "${t}" → "${titles[u]}"`);
    expect(
      changed,
      "ALERTA SEO: o title destas páginas publicadas mudou. Troque title só com motivo (o Search Console mostrou outra busca), no máximo uma vez a cada ~4 semanas por página. Se for de propósito, rode npm run seo:snapshot depois do deploy.",
    ).toEqual([]);
  });

  it(`at most ${MAX_GUIDES_PER_WEEK} new guides per week, or ${MAX_WITH_LAUNCH} with one city's launch batch (no batches of templated pages)`, () => {
    const byCity = new Map<string, typeof ALL_CONTENT_PAGES>();
    for (const p of ALL_CONTENT_PAGES) byCity.set(p.destino, [...(byCity.get(p.destino) ?? []), p]);
    const launchGuides = new Set(
      [...byCity.values()].flatMap((pages) => [...pages].sort((a, b) => a.publicadoEm.localeCompare(b.publicadoEm) || a.pagina.localeCompare(b.pagina)).slice(0, HUB_MIN_PAGES).map(contentPath)),
    );
    const perWeek = new Map<string, typeof ALL_CONTENT_PAGES>();
    for (const p of ALL_CONTENT_PAGES.filter((x) => x.publicadoEm >= LAUNCH)) perWeek.set(weekOf(p.publicadoEm), [...(perWeek.get(weekOf(p.publicadoEm)) ?? []), p]);
    const crowded = [...perWeek].flatMap(([week, pages]) => {
      const launch = pages.filter((p) => launchGuides.has(contentPath(p)));
      const regular = pages.length - launch.length;
      const launchCities = new Set(launch.map((p) => p.destino));
      const ok = regular <= MAX_GUIDES_PER_WEEK && launchCities.size <= 1 && pages.length <= (launch.length ? MAX_WITH_LAUNCH : MAX_GUIDES_PER_WEEK);
      return ok ? [] : [`semana de ${week}: ${pages.map(contentPath).join(", ")}`];
    });
    expect(
      crowded,
      `ALERTA SEO: semana com guias demais. O limite é ${MAX_GUIDES_PER_WEEK} guias novos por semana, ou ${MAX_WITH_LAUNCH} quando há o lote de lançamento (os ${HUB_MIN_PAGES} primeiros guias) de uma única cidade. Espalhe as datas de "publicadoEm" (fila em src/content/pages.ts).`,
    ).toEqual([]);
  });
});
