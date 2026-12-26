/**
 * Data for /ig: the queue read from GitHub (the same reader as /admin, so a reel shows up the moment the publisher
 * marks it publicado, with no deploy), cached 1 minute per colo in the Workers cache (the finished page is
 * kept 4 more, src/social/ig-page-cache.ts). Any failure falls back to the
 * city hubs on the page instead of an error.
 */
import { loadQueue } from "@/admin/queue-source";
import { adminEnv } from "@/admin/session";
import { igLinks, type IgLink } from "@/social/ig-links";
import { IG_LINKS_KEY, IG_LINKS_SECONDS } from "@/social/ig-page-cache";

type WorkersCaches = { default?: Cache };

export async function loadIgLinks(): Promise<IgLink[] | null> {
  const cache = (globalThis.caches as unknown as WorkersCaches | undefined)?.default;
  try {
    const hit = await cache?.match(IG_LINKS_KEY);
    if (hit) return (await hit.json()) as IgLink[];
    const links = igLinks((await loadQueue(adminEnv())).map((i) => i.post));
    await cache?.put(IG_LINKS_KEY, new Response(JSON.stringify(links), { headers: { "content-type": "application/json", "cache-control": `max-age=${IG_LINKS_SECONDS}` } }));
    return links;
  } catch {
    return null;
  }
}
