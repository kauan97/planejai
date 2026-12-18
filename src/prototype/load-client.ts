/**
 * Browser loaders of the static /dados/ assets (served with no Worker CPU and cached forever by
 * the browser). One request per file per session:
 * - destination data: the "Montando sua viagem" screen calls `prefetchDestination` so the
 *   itinerary opens with data ready;
 * - origins: the planner loads the search index; the engine needs only the shard (state) of the
 *   trip's origin, a few KB.
 */
import type { DestinationId } from "../data/destinations";
import { extrasLoaded, loadedData, register, registerExtras, registerSpanish, spanishLoaded, type DestinationData } from "./registry";
import type { RuntimeData, RuntimeExtras, RuntimeSpanish } from "./runtime";
import { RUNTIME_ASSETS, RUNTIME_EXTRAS, RUNTIME_ORIGINS, RUNTIME_SPANISH } from "./runtime/manifest";
import {
  DEFAULT_ORIGIN,
  isOriginIndexLoaded,
  isShardLoaded,
  loadedOriginNamed, nearestLoadedOrigin,
  originById,
  originShardKey,
  registerOriginIndex,
  registerOriginShard,
  shardsAround,
  type Origin,
  type OriginIndex,
  type OriginShard,
} from "./origins";

const pending = new Map<string, Promise<unknown>>();

/** Fetches a JSON asset once; concurrent callers share the request. */
function once<T>(key: string, url: string, fetcher: typeof fetch, done: (raw: never) => T): Promise<T> {
  let promise = pending.get(key) as Promise<T> | undefined;
  if (!promise) {
    promise = fetcher(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
        return res.json() as Promise<never>;
      })
      .then(done)
      .finally(() => pending.delete(key));
    pending.set(key, promise);
  }
  return promise;
}

/** The page is in Spanish: its root layout sets <html lang="es">. */
const pageIsSpanish = () => typeof document !== "undefined" && document.documentElement.lang.startsWith("es");

/**
 * The destination's data; on a Spanish page also its Spanish texts (stage E2, a few KB), so the itinerary never shows
 * our Portuguese reasons there. The Portuguese pages never download them.
 */
export async function loadDestinationClient(id: DestinationId, fetcher: typeof fetch = fetch, spanish = pageIsSpanish()): Promise<DestinationData> {
  const data = loadedData(id) ?? (await once(`dest:${id}`, (RUNTIME_ASSETS as Record<DestinationId, string>)[id], fetcher, (raw: RuntimeData) => register(id, raw)));
  if (spanish && !spanishLoaded(id)) await once(`es:${id}`, (RUNTIME_SPANISH as Record<DestinationId, string>)[id], fetcher, (raw: RuntimeSpanish) => registerSpanish(id, raw)).catch(() => {});
  return data;
}

/**
 * Search-only places (Overture) of a loaded destination: fetched when the traveler searches, or when
 * a link points to one of them (an added restaurant, a hotel from "Já tenho reserva").
 */
export async function loadExtrasClient(id: DestinationId, fetcher: typeof fetch = fetch): Promise<void> {
  await loadDestinationClient(id, fetcher);
  if (extrasLoaded(id)) return;
  await once(`extras:${id}`, (RUNTIME_EXTRAS as Record<DestinationId, string>)[id], fetcher, (raw: RuntimeExtras) => registerExtras(id, raw));
}

/** Starts the download without waiting (errors surface later, when the itinerary loads). */
export function prefetchDestination(id: DestinationId): void {
  loadDestinationClient(id).catch(() => {});
}

function loadShard(key: string, fetcher: typeof fetch): Promise<void> {
  const url = RUNTIME_ORIGINS.shards[key];
  if (isShardLoaded(key) || !url) return Promise.resolve();
  return once(`origins:${key}`, url, fetcher, (raw: OriginShard) => registerOriginShard(key, raw));
}

/**
 * The trip's origin, ready for the engine. An id that does not exist (typed by hand in the URL)
 * also loads the default origin's shard: the engine falls back to it.
 */
export async function loadOriginClient(id: string, fetcher: typeof fetch = fetch): Promise<void> {
  await loadShard(originShardKey(id), fetcher);
  if (!originById(id)) await loadShard(originShardKey(DEFAULT_ORIGIN), fetcher);
}

export function prefetchOrigin(id: string): void {
  loadOriginClient(id).catch(() => {});
}

/** Search index of every origin (the planner's "Saindo de" field). */
export function loadOriginIndexClient(fetcher: typeof fetch = fetch): Promise<void> {
  if (isOriginIndexLoaded()) return Promise.resolve();
  return once("origins:index", RUNTIME_ORIGINS.index, fetcher, (raw: OriginIndex) => registerOriginIndex(raw));
}

/** "Usar minha localização": the nearest municipality seat, loading only the states around the point. */
export async function locateOriginClient(lat: number, lng: number, fetcher: typeof fetch = fetch): Promise<Origin | null> {
  await loadOriginIndexClient(fetcher);
  const keys = shardsAround(lat, lng);
  await Promise.all(keys.map((key) => loadShard(key, fetcher)));
  if (!keys.length) return null;
  // The municipality the point is IN (04/12/2026: Ingleses, in Florianópolis, snapped to Governador Celso
  // Ramos, whose seat is closer across the bay). OSM's Nominatim answers it; the nearest seat is the fallback.
  const city = await municipalityAt(lat, lng, fetcher).catch(() => null);
  return (city && loadedOriginNamed(city.name, city.uf)) ?? nearestLoadedOrigin(lat, lng);
}

/** Municipality and state at a point (OSM Nominatim reverse, zoom 10 = city level). */
export async function municipalityAt(lat: number, lng: number, fetcher: typeof fetch = fetch): Promise<{ name: string; uf: string } | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=pt-BR&lat=${lat.toFixed(4)}&lon=${lng.toFixed(4)}`;
  const res = await Promise.race([fetcher(url), new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 4000))]);
  if (!res.ok) return null;
  const data = (await res.json()) as { address?: { city?: string; town?: string; municipality?: string; village?: string; "ISO3166-2-lvl4"?: string } };
  const a = data.address ?? {};
  const name = a.city ?? a.town ?? a.municipality ?? a.village;
  const uf = a["ISO3166-2-lvl4"]?.replace(/^BR-/, "") ?? "";
  return name ? { name, uf } : null;
}
