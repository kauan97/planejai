/**
 * Google Search Console API client and report (no SDK: JWT signed with node:crypto, plain fetch).
 *
 * Auth: a service account (project "roteirosc", gsc-reader@roteirosc.iam.gserviceaccount.com) added as a
 * user of the domain property. The key lives outside the repo: GSC_KEY_FILE (path) locally, GSC_KEY (the JSON
 * itself) in GitHub Actions. Read-only scope by default; the full scope only to resubmit the sitemap.
 *
 * There is no API to "request indexing" for ordinary pages (the Indexing API is only for job postings and
 * livestreams; using it for guides breaks Google's terms). What we automate: sitemap resubmission after each
 * publication and URL Inspection of every sitemap URL, flagging guides still out of the index after STALE_DAYS.
 */
import { createSign } from "node:crypto";

export const SCOPE_READ = "https://www.googleapis.com/auth/webmasters.readonly";
export const SCOPE_FULL = "https://www.googleapis.com/auth/webmasters";
/** A page published this many days ago and still not indexed goes to the "request by hand" list. */
export const STALE_DAYS = 7;

export type ServiceAccountKey = { client_email: string; private_key: string; token_uri: string };
type Fetch = typeof fetch;

export function parseKey(json: string): ServiceAccountKey {
  const k = JSON.parse(json) as Partial<ServiceAccountKey> & { type?: string };
  if (k.type !== "service_account" || !k.client_email || !k.private_key) throw new Error("Chave do GSC inválida: esperado o JSON de uma conta de serviço");
  return { client_email: k.client_email, private_key: k.private_key, token_uri: k.token_uri ?? "https://oauth2.googleapis.com/token" };
}

const b64url = (v: string | object) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

/** Signed JWT assertion for the OAuth "jwt-bearer" grant (RFC 7523), valid for one hour. */
export function signAssertion(key: ServiceAccountKey, scope: string, nowSec: number): string {
  const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ iss: key.client_email, scope, aud: key.token_uri, iat: nowSec, exp: nowSec + 3600 })}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url")}`;
}

export async function accessToken(key: ServiceAccountKey, scope: string, f: Fetch = fetch, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const res = await f(key.token_uri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signAssertion(key, scope, nowSec) }),
  });
  const body = (await res.json()) as { access_token?: string; error_description?: string; error?: string };
  if (!res.ok || !body.access_token) throw new Error(`GSC: token recusado (${res.status}): ${body.error_description ?? body.error ?? "sem detalhe"}`);
  return body.access_token;
}

// ---------- API ----------

export type Dimension = "query" | "page" | "country" | "device" | "date";
export type Row = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type Sitemap = { path: string; lastSubmitted?: string; lastDownloaded?: string; isPending?: boolean; errors?: string; warnings?: string; contents?: { type: string; submitted?: string; indexed?: string }[] };
export type IndexStatus = {
  verdict?: string;
  coverageState?: string;
  indexingState?: string;
  robotsTxtState?: string;
  pageFetchState?: string;
  lastCrawlTime?: string;
  googleCanonical?: string;
  userCanonical?: string;
};
export type Inspection = { url: string; status: IndexStatus; link?: string };

const WM = "https://www.googleapis.com/webmasters/v3";
const INSPECT = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect";

export function gscClient(token: string, site: string, f: Fetch = fetch) {
  const s = encodeURIComponent(site);
  const call = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
    const res = await f(url, { ...init, headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init.headers } });
    const text = await res.text();
    if (!res.ok) throw new Error(`GSC ${init.method ?? "GET"} ${url.replace(/\?.*/, "")} → ${res.status}: ${text.slice(0, 300)}`);
    return (text ? JSON.parse(text) : {}) as T;
  };
  return {
    sites: () => call<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(`${WM}/sites`).then((r) => r.siteEntry ?? []),
    /** Paginates past the 25k row cap. dataState "all" includes the last ~2 days, still being finalized. */
    async query(startDate: string, endDate: string, dimensions: Dimension[]): Promise<Row[]> {
      const rows: Row[] = [];
      for (let startRow = 0; ; startRow += 25000) {
        const r = await call<{ rows?: Row[] }>(`${WM}/sites/${s}/searchAnalytics/query`, {
          method: "POST",
          body: JSON.stringify({ startDate, endDate, dimensions, rowLimit: 25000, startRow, dataState: "all" }),
        });
        rows.push(...(r.rows ?? []));
        if ((r.rows?.length ?? 0) < 25000) return rows;
      }
    },
    sitemaps: () => call<{ sitemap?: Sitemap[] }>(`${WM}/sites/${s}/sitemaps`).then((r) => r.sitemap ?? []),
    submitSitemap: (feed: string) => call<object>(`${WM}/sites/${s}/sitemaps/${encodeURIComponent(feed)}`, { method: "PUT" }),
    async inspect(url: string): Promise<Inspection> {
      const r = await call<{ inspectionResult?: { indexStatusResult?: IndexStatus; inspectionResultLink?: string } }>(INSPECT, {
        method: "POST",
        body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "pt-BR" }),
      });
      return { url, status: r.inspectionResult?.indexStatusResult ?? {}, link: r.inspectionResult?.inspectionResultLink };
    },
  };
}
export type GscClient = ReturnType<typeof gscClient>;

/** `<loc>` (and `<lastmod>`) of each `<url>` in a sitemap. */
export function parseSitemap(xml: string): { url: string; lastmod?: string }[] {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, block = ""]) => ({
    url: /<loc>\s*([^<\s]+)\s*<\/loc>/.exec(block)?.[1] ?? "",
    lastmod: /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/.exec(block)?.[1],
  })).filter((u) => u.url);
}

// ---------- report ----------

export type ReportInput = {
  site: string;
  today: string; // YYYY-MM-DD
  start: string;
  end: string;
  totals?: Row;
  byQuery: Row[];
  byPage: Row[];
  byPageQuery: Row[];
  byCountry: Row[];
  byDevice: Row[];
  sitemaps: Sitemap[];
  inspections: Inspection[];
  /** Absolute URL → publication date (guides: `publicadoEm`; others: sitemap lastmod). */
  published: Map<string, string>;
  /** Paths shown on the home page (HOME_GUIDES), to compare with impressions. */
  homeGuides?: string[];
};

export const isIndexed = (s: IndexStatus) => s.verdict === "PASS";
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
/** Path of a URL on the canonical origin; any other origin (http://, www.) stays whole, so a duplicate shows. */
const pathOf = (url: string) => (url.startsWith("https://roteirosc.com.br") ? url.slice("https://roteirosc.com.br".length) || "/" : url);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const pos = (x: number) => x.toFixed(1);
const key = (r: Row, i = 0) => r.keys[i] ?? "";
const cell = (s: string) => s.replace(/\|/g, "\\|");

/** Pages not indexed `STALE_DAYS`+ days after publication: the only ones worth "Solicitar indexação" by hand. */
export function staleInspections(i: Pick<ReportInput, "inspections" | "published" | "today">): (Inspection & { days: number })[] {
  return i.inspections
    .filter((x) => !isIndexed(x.status))
    .map((x) => ({ ...x, days: i.published.has(x.url) ? daysBetween(i.published.get(x.url)!, i.today) : Infinity }))
    .filter((x) => x.days >= STALE_DAYS);
}

/** The Google canonical differs from ours: the page is treated as a duplicate of another one. */
export const canonicalMismatches = (ins: Inspection[]) =>
  ins.filter((x) => x.status.googleCanonical && x.status.userCanonical && x.status.googleCanonical !== x.status.userCanonical);

/** Queries ranking 5–20 with some impressions: closest to page 1, where a section or title test pays off. */
export const strikingDistance = (rows: Row[], minImpressions = 5) =>
  rows.filter((r) => r.position >= 5 && r.position <= 20 && r.impressions >= minImpressions).sort((a, b) => b.impressions - a.impressions);

export function buildReport(i: ReportInput): string {
  const out: string[] = [];
  const indexed = i.inspections.filter((x) => isIndexed(x.status));
  const stale = staleInspections(i);
  const t = i.totals;
  out.push(`# Search Console — ${i.site}`, "", `Gerado em ${i.today}. Desempenho de ${i.start} a ${i.end} (os 2–3 últimos dias ainda são parciais).`, "");
  out.push("## Resumo", "");
  out.push(`- Cliques: **${t?.clicks ?? 0}** · Impressões: **${t?.impressions ?? 0}** · CTR: ${t ? pct(t.ctr) : "–"} · Posição média: ${t ? pos(t.position) : "–"}`);
  if (!i.inspections.length) out.push("- Indexação: não inspecionada nesta rodada (--no-inspect)", "");
  else {
    out.push(`- Indexadas: **${indexed.length} de ${i.inspections.length}** URLs do sitemap`);
    out.push(`- Para pedir indexação à mão (publicadas há ${STALE_DAYS}+ dias e fora do índice): **${stale.length}**`, "");
  }

  if (stale.length) {
    out.push(`## Pedir indexação à mão`, "", "Abra o link, clique em **Solicitar indexação**. Antes, confira o motivo: se for canonical ou noindex, pedir não resolve.", "");
    out.push("| Página | Dias | Estado | Abrir |", "|---|---:|---|---|");
    for (const x of stale) out.push(`| ${pathOf(x.url)} | ${Number.isFinite(x.days) ? x.days : "?"} | ${cell(x.status.coverageState ?? "sem dado")} | ${x.link ? `[inspeção](${x.link})` : "–"} |`);
    out.push("");
  }

  const mism = canonicalMismatches(i.inspections);
  if (mism.length) {
    out.push("## Canonical diferente do nosso", "", "| Página | Nosso | Do Google |", "|---|---|---|");
    for (const x of mism) out.push(`| ${pathOf(x.url)} | ${x.status.userCanonical} | ${x.status.googleCanonical} |`);
    out.push("");
  }

  out.push("## Indexação por URL", "", "| Página | Publicada | Estado | Último rastreio |", "|---|---|---|---|");
  const sorted = [...i.inspections].sort((a, b) => Number(isIndexed(a.status)) - Number(isIndexed(b.status)) || a.url.localeCompare(b.url));
  for (const x of sorted) {
    const mark = isIndexed(x.status) ? "✅" : "⏳";
    out.push(`| ${pathOf(x.url)} | ${i.published.get(x.url) ?? "–"} | ${mark} ${cell(x.status.coverageState ?? "sem dado")} | ${x.status.lastCrawlTime?.slice(0, 10) ?? "nunca"} |`);
  }
  out.push("");

  out.push("## Sitemaps", "");
  if (!i.sitemaps.length) out.push("Nenhum sitemap enviado.");
  for (const sm of i.sitemaps) {
    const c = sm.contents?.find((x) => x.type === "web");
    out.push(`- ${sm.path}: enviado ${sm.lastSubmitted?.slice(0, 10) ?? "–"}, lido ${sm.lastDownloaded?.slice(0, 10) ?? "–"}${sm.isPending ? " (pendente)" : ""}, ${c?.submitted ?? "?"} URLs, erros ${sm.errors ?? 0}, avisos ${sm.warnings ?? 0}`);
  }
  out.push("");

  const table = (title: string, rows: Row[], label: (r: Row) => string, limit = 40) => {
    out.push(`## ${title}`, "");
    if (!rows.length) return out.push("Sem dados ainda.", "");
    out.push("| | Cliques | Impr. | CTR | Pos. |", "|---|---:|---:|---:|---:|");
    for (const r of rows.slice(0, limit)) out.push(`| ${cell(label(r))} | ${r.clicks} | ${r.impressions} | ${pct(r.ctr)} | ${pos(r.position)} |`);
    out.push("");
  };
  const byImp = (rows: Row[]) => [...rows].sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks);
  const home = new Set(i.homeGuides ?? []);
  table("Páginas", byImp(i.byPage), (r) => `${pathOf(key(r))}${home.has(pathOf(key(r))) ? " 🏠" : ""}`);
  if (home.size) {
    const seen = new Set(i.byPage.map((r) => pathOf(key(r))));
    const silent = [...home].filter((p) => !seen.has(p));
    out.push(`🏠 = na home (HOME_GUIDES). Na home e sem nenhuma impressão: ${silent.length ? silent.join(", ") : "nenhuma"}.`, "");
  }
  table("Consultas", byImp(i.byQuery), (r) => key(r), 60);
  table("Quase na 1ª página (posição 5–20, 5+ impressões)", strikingDistance(i.byPageQuery), (r) => `${key(r, 1)} → ${pathOf(key(r))}`, 30);
  table("Países", byImp(i.byCountry), (r) => `${key(r).toUpperCase()}${["arg", "ury", "pry", "chl"].includes(key(r)) ? " ⭐" : ""}`, 15);
  out.push("⭐ = público da versão em espanhol (gatilho dos guias em espanhol).", "");
  table("Dispositivos", byImp(i.byDevice), (r) => key(r));
  return out.join("\n");
}
