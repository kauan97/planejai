import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { parseInmet, parseMet, type ForecastPayload, type InmetResponse, type MetResponse } from "@/prototype/forecast";

/**
 * GET /api/tempo?destino=<id>&lat=<..>&lng=<..>: the forecast (MET Norway) and the official warnings
 * (INMET) for one destination, as a small JSON. The only request-time code of the itinerary.
 *
 * - MET Norway's terms ask for an identifying User-Agent and for caching (a browser cannot set the
 *   User-Agent), and INMET's list is ~400 KB for the whole country: both go through here.
 * - Cached at the edge for 30 minutes per destination and point (coordinates come rounded by the client;
 *   MET's own data changes about every 30 minutes). In `next dev` there is no edge cache: plain fetches.
 */
export const dynamic = "force-dynamic";

const USER_AGENT = "RoteiroSC/1.0 (+https://roteirosc.com.br)";
const MET_URL = "https://api.met.no/weatherapi/locationforecast/2.0/complete";
const INMET_URL = "https://apiprevmet3.inmet.gov.br/avisos/ativos";
const TTL_S = 30 * 60;
const TIMEOUT_MS = 3500;

type EdgeCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, res: Response): Promise<void> };
const edgeCache = (): EdgeCache | null => (globalThis as { caches?: { default?: EdgeCache } }).caches?.default ?? null;

const coord = (v: string | null, min: number, max: number) => {
  const n = Number(v);
  return v !== null && Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 100) / 100 : null;
};

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const destino = url.searchParams.get("destino") ?? "";
  const d = DESTINATIONS[destino as DestinationId];
  const lat = coord(url.searchParams.get("lat"), -34, -25);
  const lng = coord(url.searchParams.get("lng"), -54, -47);
  // Only points inside the destination's box: the route is not a free weather proxy for anywhere.
  if (!d || lat === null || lng === null || lat < d.bounds.minLat || lat > d.bounds.maxLat || lng < d.bounds.minLng || lng > d.bounds.maxLng) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const key = new Request(`https://cache.roteirosc/tempo/${destino}/${lat.toFixed(2)},${lng.toFixed(2)}`);
  const cache = edgeCache();
  const hit = await cache?.match(key);
  if (hit) return hit;

  const today = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
  const [met, inmet] = await Promise.all([
    getJson<MetResponse>(`${MET_URL}?lat=${lat.toFixed(2)}&lon=${lng.toFixed(2)}`, { "User-Agent": USER_AGENT }),
    getJson<InmetResponse>(INMET_URL, { "User-Agent": USER_AGENT }),
  ]);
  if (!met && !inmet) return Response.json({ error: "upstream" }, { status: 502 });

  const payload: ForecastPayload = {
    days: met ? [...parseMet(met).values()].filter((x) => x.date >= today) : [],
    alerts: inmet ? parseInmet(inmet, d.ibge, today) : [],
    fetchedAt: new Date().toISOString(),
  };
  const res = Response.json(payload, { headers: { "Cache-Control": `public, max-age=${TTL_S}` } });
  if (cache && met) await cache.put(key, res.clone());
  return res;
}
