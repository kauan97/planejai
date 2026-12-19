import { parsePtax, ptaxUrl } from "./ptax";

/**
 * GET /api/cambio → { rate, date } (dollar PTAX, Banco Central) or 204. The upstream answer is cached at the edge for
 * 12 h, so the Banco Central gets a handful of requests a day; the browser keeps it for 1 h.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const res = await fetch(ptaxUrl(new Date().toISOString().slice(0, 10)), {
      headers: { Accept: "application/json" },
      cf: { cacheTtl: 43200, cacheEverything: true },
    } as RequestInit);
    const ptax = res.ok ? parsePtax(await res.json()) : null;
    if (!ptax) return new Response(null, { status: 204 });
    return Response.json(ptax, { headers: { "Cache-Control": "public, max-age=3600" } });
  } catch {
    // No dollar is better than a wrong one: the screen simply hides it.
    return new Response(null, { status: 204 });
  }
}
