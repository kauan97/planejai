/**
 * Server loader of the destination data (tests and server pages): the compact runtime file of ONE
 * destination (src/prototype/runtime/<id>.json, built by `npm run data:runtime`), on demand.
 * The browser loads the same file as a static asset (load-client.ts).
 */
import "server-only";
import type { DestinationId } from "../data/destinations";
import { extrasLoaded, loadedData, register, registerExtras, type DestinationData } from "./registry";
import type { RuntimeData, RuntimeExtras } from "./runtime";
import { isShardLoaded, registerAllOrigins, type OriginShard } from "./origins";

export { destinationData, isLoaded, configOnly, type DestinationData } from "./registry";

// Each destination is its own chunk, evaluated only when a trip goes there.
const LOADERS: Record<DestinationId, () => Promise<{ default: unknown }>> = {
  florianopolis: () => import("./runtime/florianopolis.json"),
  urubici: () => import("./runtime/urubici.json"),
  bombinhas: () => import("./runtime/bombinhas.json"),
};

const EXTRAS: Record<DestinationId, () => Promise<{ default: unknown }>> = {
  florianopolis: () => import("./runtime/florianopolis-busca.json"),
  urubici: () => import("./runtime/urubici-busca.json"),
  bombinhas: () => import("./runtime/bombinhas-busca.json"),
};

/** Server and tests: the destination plus its search-only places (the browser fetches those on demand). */
export async function loadDestination(id: DestinationId): Promise<DestinationData> {
  const data = loadedData(id) ?? register(id, (await LOADERS[id]()).default as RuntimeData);
  if (!extrasLoaded(id)) registerExtras(id, (await EXTRAS[id]()).default as RuntimeExtras);
  return data;
}

/** Every origin at once (server and tests; the browser loads one state shard instead). */
export async function loadOrigins(): Promise<void> {
  if (isShardLoaded("35")) return;
  registerAllOrigins((await import("./runtime/origins.json")).default as OriginShard);
}
