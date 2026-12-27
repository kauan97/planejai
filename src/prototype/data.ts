/**
 * Server loader of the destination data (tests and server pages): the compact runtime file of ONE
 * destination (public/dados/, built by `npm run data:runtime`), on demand. The browser downloads the same file
 * (load-client.ts).
 */
import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { DestinationId } from "../data/destinations";
import { extrasLoaded, loadedData, register, registerExtras, registerSpanish, spanishLoaded, type DestinationData } from "./registry";
import type { RuntimeData, RuntimeExtras, RuntimeSpanish } from "./runtime";
import { RUNTIME_ASSETS, RUNTIME_EXTRAS, RUNTIME_ORIGINS, RUNTIME_SPANISH } from "./runtime/manifest";
import { isShardLoaded, registerOriginShard, type OriginShard } from "./origins";

export { destinationData, isLoaded, configOnly, type DestinationData } from "./registry";

/**
 * Reads one public /dados/ file: from disk in the build, in dev and in the tests. On the Worker there is no disk and the
 * pages that use this are already prerendered; if one ever renders there, the same file comes from the static assets.
 * Never `import` these files here: the bundler would put every city inside the Worker (4 MB, 26/12/2026).
 */
async function readAsset<T>(path: string): Promise<T> {
  let text: string;
  try {
    text = await readFile(join(/*turbopackIgnore: true*/ process.cwd(), "public", path), "utf8");
  } catch (missing) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    let assets: { fetch(url: string): Promise<Response> } | undefined;
    try {
      assets = (getCloudflareContext().env as unknown as { ASSETS?: typeof assets }).ASSETS;
    } catch {}
    if (!assets) throw missing;
    const res = await assets.fetch(`https://assets.local${path}`);
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    text = await res.text();
  }
  return JSON.parse(text) as T;
}

/** Server and tests: the destination plus its search-only places and Spanish texts (the browser fetches those on demand). */
export async function loadDestination(id: DestinationId): Promise<DestinationData> {
  const data = loadedData(id) ?? register(id, await readAsset<RuntimeData>(RUNTIME_ASSETS[id]));
  if (!extrasLoaded(id)) registerExtras(id, await readAsset<RuntimeExtras>(RUNTIME_EXTRAS[id]));
  if (!spanishLoaded(id)) registerSpanish(id, await readAsset<RuntimeSpanish>(RUNTIME_SPANISH[id]));
  return data;
}

/** Every origin at once (server and tests; the browser loads one state shard instead). */
export async function loadOrigins(): Promise<void> {
  if (Object.keys(RUNTIME_ORIGINS.shards).every(isShardLoaded)) return;
  await Promise.all(
    Object.entries(RUNTIME_ORIGINS.shards).map(async ([key, path]) => registerOriginShard(key, await readAsset<OriginShard>(path))),
  );
}
