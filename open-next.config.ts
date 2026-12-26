import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Prerendered pages are served from Workers static assets instead of being rendered again on every
 * request: without an incremental cache, even static pages cost 15–55 ms of CPU (measured
 * 09/11/2026), above the 10 ms of the free plan. Read-only: no revalidation (ISR) yet. When the
 * public SEO pages need ISR, this becomes an R2/KV cache (still free tier).
 * Cache interception (26/12/2026): those pages are answered in the routing layer, without starting the Next server.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
});
