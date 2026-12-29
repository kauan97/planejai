/** Their public site: the sitemap lists every route page that exists; anything else answers 404 (28/12/2026). */
export const SITEMAP = "https://deonibus.com/sitemap.xml";
export const BASE = "https://deonibus.com/passagens-de-onibus/";
const UA = "Mozilla/5.0 (compatible; RoteiroSC-data/1.0)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function get(url: string): Promise<{ status: number; body: string }> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40_000) });
      if (res.status === 202 && attempt < 5) {
        await sleep(60_000);
        continue;
      }
      if (res.status !== 200 && res.status !== 404) throw new Error(`HTTP ${res.status}`);
      return { status: res.status, body: await res.text() };
    } catch (e) {
      if (attempt >= 3) throw new Error(`${url}: ${String(e)}; parei aqui (rode de novo depois)`);
      await sleep(5_000);
    }
  }
}
const locs = (xml: string) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]!);

/** Every published route, as [from, to] in their own spelling. */
export async function publishedRoutes(): Promise<[string, string][]> {
  const pairs: [string, string][] = [];
  for (const url of locs((await get(SITEMAP)).body).filter((u) => u.includes("/rotas/")))
    for (const loc of locs((await get(url)).body)) {
      const path = loc.replace(BASE, "").split(/\/|-para-/);
      if (path.length === 2) pairs.push([path[0]!, path[1]!]);
    }
  if (pairs.length < 50_000) throw new Error(`Só ${pairs.length} trechos no sitemap: o formato mudou?`);
  return pairs;
}
