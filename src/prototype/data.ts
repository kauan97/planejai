/**
 * Server loader of the destination data (tests and server pages): the compact runtime file of ONE
 * destination (src/prototype/runtime/<id>.json, built by `npm run data:runtime`), on demand.
 * The browser loads the same file as a static asset (load-client.ts).
 */
import "server-only";
import type { DestinationId } from "../data/destinations";
import { extrasLoaded, loadedData, register, registerExtras, registerSpanish, spanishLoaded, type DestinationData } from "./registry";
import type { RuntimeData, RuntimeExtras, RuntimeSpanish } from "./runtime";
import { isShardLoaded, registerAllOrigins, type OriginShard } from "./origins";

export { destinationData, isLoaded, configOnly, type DestinationData } from "./registry";

// Each destination is its own chunk, evaluated only when a trip goes there. The path comes from the
// destination id (destinations.ts), so a new destination needs no line here.
const LOADERS = (id: DestinationId): Promise<{ default: unknown }> => import(`./runtime/${id}.json`);
const EXTRAS = (id: DestinationId): Promise<{ default: unknown }> => import(`./runtime/${id}-busca.json`);
const SPANISH = (id: DestinationId): Promise<{ default: unknown }> => import(`./runtime/${id}.es.json`);

/** Server and tests: the destination plus its search-only places and Spanish texts (the browser fetches those on demand). */
export async function loadDestination(id: DestinationId): Promise<DestinationData> {
  const data = loadedData(id) ?? register(id, (await LOADERS(id)).default as RuntimeData);
  if (!extrasLoaded(id)) registerExtras(id, (await EXTRAS(id)).default as RuntimeExtras);
  if (!spanishLoaded(id)) registerSpanish(id, (await SPANISH(id)).default as RuntimeSpanish);
  return data;
}

/** Every origin at once (server and tests; the browser loads one state shard instead). */
export async function loadOrigins(): Promise<void> {
  if (isShardLoaded("35")) return;
  registerAllOrigins((await import("./runtime/origins.json")).default as unknown as OriginShard);
}
