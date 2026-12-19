import { ECB_URL, parseEcb, parsePtax, ptaxUrl, type Ptax } from "./ptax";

/**
 * GET /api/cambio → { rate, date, source } or 204. The PTAX (Banco Central do Brasil) first; when it refuses
 * (Olinda answers 403 to Cloudflare's IPs), the European Central Bank reference rate, named as such on the screen.
 * Successful upstream answers are cached at the edge for 12 h; the browser keeps ours for 1 h.
 */
export const dynamic = "force-dynamic";

const init = {
  headers: { Accept: "application/json", "User-Agent": "roteirosc-cambio/1.0 (+https://roteirosc.com.br)" },
  cf: { cacheTtlByStatus: { "200-299": 43200, "300-599": 0 }, cacheEverything: true },
} as RequestInit;

async function tryFetch(url: string, parse: (body: unknown) => Ptax | null, label: string): Promise<Ptax | null> {
  try {
    const res = await fetch(url, init);
    const rate = res.ok ? parse(await res.json()) : null;
    if (!rate) console.warn(`cambio: ${label} sem cotação (HTTP ${res.status})`);
    return rate;
  } catch (err) {
    console.warn(`cambio: ${label} falhou (${err instanceof Error ? err.message : String(err)})`);
    return null;
  }
}

export async function GET(): Promise<Response> {
  const rate =
    (await tryFetch(ptaxUrl(new Date().toISOString().slice(0, 10)), parsePtax, "PTAX")) ?? (await tryFetch(ECB_URL, parseEcb, "BCE"));
  // No dollar is better than a wrong one: the screen simply hides it.
  if (!rate) return new Response(null, { status: 204 });
  return Response.json(rate, { headers: { "Cache-Control": "public, max-age=3600" } });
}
