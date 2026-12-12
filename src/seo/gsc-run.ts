/**
 * npm run gsc                      → performance, sitemaps and URL Inspection of every sitemap URL; writes
 *                                    .cache/gsc/<date>/ (raw JSON + relatorio.md) and prints the summary
 * npm run gsc -- --no-inspect      → skip URL Inspection (2,000/day quota; ~60 URLs today)
 * npm run gsc -- --since=YYYY-MM-DD → performance window start (default: SITE_INDEXABLE_SINCE)
 * npm run gsc -- --submit-sitemap  → only resubmit /sitemap.xml (used by the daily guide release)
 * npm run gsc -- --fail-on-stale   → exit 1 when a page is out of the index STALE_DAYS after publication
 *                                    (weekly workflow: the failure e-mail is the alert)
 *
 * Credentials: GSC_KEY (service account JSON, GitHub Actions) or GSC_KEY_FILE (path, .env.local);
 * GSC_SITE defaults to the domain property. Run with --conditions=react-server so content/pages.ts loads.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ALL_CITY_HUBS, ALL_CONTENT_PAGES, HOME_GUIDES, contentPath, hubPath } from "@/content/pages";
import { SITE } from "@/app/site";
import {
  accessToken,
  buildReport,
  gscClient,
  type Inspection,
  parseKey,
  parseSitemap,
  type Row,
  SCOPE_FULL,
  SCOPE_READ,
  staleInspections,
  STALE_DAYS,
} from "./gsc";

/** `SITE.indexable` went live with the 03/12/2026 deploy. */
const SITE_INDEXABLE_SINCE = "2026-12-03";
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

function env(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  if (!existsSync(".env.local")) return undefined;
  return new RegExp(`^${name}=(.*)$`, "m").exec(readFileSync(".env.local", "utf8"))?.[1]?.trim().replace(/^["']|["']$/g, "");
}

function loadKey() {
  const inline = env("GSC_KEY");
  if (inline) return parseKey(inline);
  const file = (env("GSC_KEY_FILE") ?? "~/.config/roteirosc/gsc-key.json").replace(/^~/, homedir());
  if (!existsSync(file)) throw new Error(`Chave do GSC não encontrada em ${file}: defina GSC_KEY_FILE no .env.local (ou GSC_KEY no CI)`);
  return parseKey(readFileSync(file, "utf8"));
}

const site = env("GSC_SITE") ?? `sc-domain:${new URL(SITE.url).hostname}`;
const origin = SITE.url.replace(/\/$/, "");
const today = new Date().toISOString().slice(0, 10);
const sitemapUrl = `${origin}/sitemap.xml`;

/** Publication date of each public URL: guides by `publicadoEm`, hubs by their 5th guide, the rest (place pages,
 * home, /destinos) by the sitemap lastmod. */
function publicationDates(fromSitemap: { url: string; lastmod?: string }[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const u of fromSitemap) if (u.lastmod) m.set(u.url, u.lastmod.slice(0, 10));
  const byDestino = new Map<string, string[]>();
  for (const p of ALL_CONTENT_PAGES) {
    m.set(origin + contentPath(p), p.publicadoEm);
    byDestino.set(p.destino, [...(byDestino.get(p.destino) ?? []), p.publicadoEm].sort());
  }
  // A hub goes live with its 5th guide.
  for (const h of ALL_CITY_HUBS) {
    const fifth = byDestino.get(h.destino)?.[4];
    if (fifth) m.set(origin + hubPath(h.destino), fifth);
  }
  return m;
}

async function pool<T, R>(items: T[], size: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  }));
  return out;
}

async function main() {
  const key = loadKey();

  if (flag("submit-sitemap")) {
    const gsc = gscClient(await accessToken(key, SCOPE_FULL), site);
    await gsc.submitSitemap(sitemapUrl);
    console.log(`Sitemap reenviado: ${sitemapUrl} (${site})`);
    return;
  }

  const gsc = gscClient(await accessToken(key, SCOPE_READ), site);
  const sites = await gsc.sites();
  if (!sites.some((s) => s.siteUrl === site && s.permissionLevel !== "siteUnverifiedUser"))
    throw new Error(`A conta ${key.client_email} não tem acesso a ${site}. Vistas: ${sites.map((s) => `${s.siteUrl} (${s.permissionLevel})`).join(", ") || "nenhuma"}. Adicione-a em Definições → Utilizadores e autorizações.`);

  const start = opt("since") ?? SITE_INDEXABLE_SINCE;
  const [totals, byQuery, byPage, byPageQuery, byCountry, byDevice, byDate] = await Promise.all([
    gsc.query(start, today, []),
    gsc.query(start, today, ["query"]),
    gsc.query(start, today, ["page"]),
    gsc.query(start, today, ["page", "query"]),
    gsc.query(start, today, ["country"]),
    gsc.query(start, today, ["device"]),
    gsc.query(start, today, ["date"]),
  ]);
  const sitemaps = await gsc.sitemaps();

  const res = await fetch(sitemapUrl);
  if (!res.ok) throw new Error(`Sitemap ${sitemapUrl} → ${res.status}`);
  const inSitemap = parseSitemap(await res.text());
  const published = publicationDates(inSitemap);

  let inspections: Inspection[] = [];
  if (!flag("no-inspect")) {
    let done = 0;
    inspections = await pool(inSitemap, 4, async ({ url }) => {
      const r = await gsc.inspect(url);
      if (++done % 10 === 0) process.stderr.write(`  inspecionadas ${done}/${inSitemap.length}\n`);
      return r;
    });
  }

  const dir = join(".cache", "gsc", today);
  mkdirSync(dir, { recursive: true });
  const raw: Record<string, unknown> = { totals, byQuery, byPage, byPageQuery, byCountry, byDevice, byDate, sitemaps, inspections, inSitemap };
  for (const [name, data] of Object.entries(raw)) writeFileSync(join(dir, `${name}.json`), JSON.stringify(data, null, 2));

  const report = buildReport({
    site,
    today,
    start,
    end: today,
    totals: (totals as Row[])[0],
    byQuery,
    byPage,
    byPageQuery,
    byCountry,
    byDevice,
    sitemaps,
    inspections,
    published,
    homeGuides: HOME_GUIDES.map(([d, p]) => contentPath({ destino: d, pagina: p })),
  });
  writeFileSync(join(dir, "relatorio.md"), report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);

  const summary = report.split("\n## ").slice(0, 2).join("\n## ");
  console.log(summary.replace(/\*\*/g, ""));
  console.log(`\nRelatório completo: ${join(dir, "relatorio.md")}`);

  const stale = staleInspections({ inspections, published, today });
  if (flag("fail-on-stale") && stale.length) {
    console.error(`\n${stale.length} página(s) fora do índice há ${STALE_DAYS}+ dias:\n${stale.map((s) => `  ${s.url}`).join("\n")}`);
    process.exit(1);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
