import manifest from "../manifest";

/**
 * The site's manifest for the tech lead's own devices (RootDocument's INTERNAL_SCRIPT points to it once the device
 * is internal): the Home Screen app opens at `/?interno=1`, so it marks its own storage and never counts in D1.
 */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(JSON.stringify({ ...manifest(), start_url: "/?interno=1" }), {
    headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400", "x-robots-tag": "noindex" },
  });
}
