/**
 * The Worker entry (wrangler.jsonc main): answers the admin video proxy itself, keeps the finished /ig page
 * for a few minutes (src/social/ig-page-cache.ts) and hands everything else to OpenNext.
 * Why the proxy lives here and not in Next: src/admin/release-proxy.ts (Error 1102 on 20/12/2026).
 * Re-exports OpenNext's Durable Object classes so the bundle keeps the same shape as .open-next/worker.js.
 */
// @ts-expect-error: built by `opennextjs-cloudflare build` (scripts/build-worker.mjs), not type-checked
import handler from "./.open-next/worker.js";
import { RELEASE_PATH, serveReleaseAsset } from "./src/admin/release-proxy";
import type { GenDb } from "./src/admin/session-gen";
import { isIgPageView, serveIgPage } from "./src/social/ig-page-cache";

type Env = { ADMIN_SESSION_KEY?: string; DB?: GenDb; VERSION?: { id: string } };
type Ctx = { waitUntil(work: Promise<unknown>): void };
type OpenNextHandler = { fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> };

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    if (new URL(request.url).pathname.startsWith(RELEASE_PATH)) {
      return serveReleaseAsset(request, { sessionKey: env.ADMIN_SESSION_KEY, db: env.DB, fetch: (input, init) => fetch(input, init), now: Date.now() });
    }
    if (isIgPageView(request)) {
      return serveIgPage(request, {
        render: (r) => (handler as OpenNextHandler).fetch(r, env, ctx),
        cache: (caches as unknown as { default: Cache }).default,
        version: env.VERSION?.id,
        waitUntil: (work) => ctx.waitUntil(work),
      });
    }
    return (handler as OpenNextHandler).fetch(request, env, ctx);
  },
};

// @ts-expect-error: see above
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from "./.open-next/worker.js";
