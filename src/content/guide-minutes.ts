import "server-only";
import { DESTINATIONS, type DestinationId } from "@/data/destinations";
import { buildItinerary, buildVersions, placeById } from "@/prototype/engine";
import { loadDestination, loadOrigins } from "@/prototype/data";
import type { TripParams } from "@/prototype/params";
import { DEFAULTS } from "@/prototype/query";
import { isStatePage } from "./pages";
import { readingMinutes } from "./reading";
import type { ContentBlock, ContentPage } from "./schema";

/** The example itinerary of a "roteiro" block (the guide page shows it; its stops count in the reading time). */
export function exampleTrip(destino: DestinationId, b: Extract<ContentBlock, { tipo: "roteiro" }>) {
  const group = b.perfil === "familia" ? { adultos: 2, criancas: [6, 9] } : b.perfil === "amigos" ? { adultos: 4, criancas: [] } : { adultos: 2, criancas: [] };
  // `var`: the meal rules of new itineraries; `noDraw`: the page always shows the best house, not a drawn one.
  const trip: TripParams = { ...DEFAULTS, var: true, destino, de: DESTINATIONS[destino].ibge[0]!, dias: b.dias, mes: b.mes, ...group };
  const version = buildVersions(trip)[0]!;
  return { perfil: b.perfil, trip, version, itinerary: buildItinerary(trip, version, { noDraw: true }) };
}
export type ExampleTrip = ReturnType<typeof exampleTrip>;

/** Places a guide shows (its "lugares" blocks, only the ids our data knows). Data must be loaded. */
export function guidePlaces(page: ContentPage) {
  const destino = isStatePage(page) ? null : (page.destino as DestinationId);
  return page.blocos
    .flatMap((b) => (b.tipo === "lugares" ? b.ids.map((id) => ({ d: (b.destino ?? destino)!, id })) : []))
    .map((r) => ({ d: r.d, p: placeById(r.d, r.id) }))
    .filter((x): x is { d: DestinationId; p: NonNullable<typeof x.p> } => Boolean(x.p));
}

const cache = new Map<string, number>();

/**
 * Reading time of any guide, the same number its page shows (guide cards, 06/12/2026, tech lead): loads the
 * data it needs (cities, origins for an example itinerary) and builds the itinerary once per guide.
 */
export async function guideMinutes(page: ContentPage): Promise<number> {
  const key = `${page.destino}/${page.pagina}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const destino = isStatePage(page) ? null : (page.destino as DestinationId);
  const needed = new Set<DestinationId>([...(destino ? [destino] : []), ...page.blocos.flatMap((b) => (b.tipo === "lugares" && b.destino ? [b.destino] : []))]);
  for (const d of needed) await loadDestination(d);
  const roteiros = page.blocos.flatMap((b) => (b.tipo === "roteiro" ? [b] : []));
  if (roteiros.length) await loadOrigins();
  const stops = destino ? roteiros.reduce((n, b) => n + exampleTrip(destino, b).itinerary.days.reduce((m, d) => m + d.stops.length, 0), 0) : 0;
  const minutes = readingMinutes(page, { places: guidePlaces(page).length, stops });
  cache.set(key, minutes);
  return minutes;
}
