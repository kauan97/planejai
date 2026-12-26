/**
 * The finished /ig HTML, kept for a few minutes per colo in the Workers cache (26/12/2026). The page is rendered per
 * request so a reel shows up without a deploy, and each render cost 120–170 ms of CPU (free plan: 10 ms), for a page
 * that is the same for everybody: `via` is read in the browser (open-script.ts), so counting does not change.
 * No Next or zod imports here: worker.ts bundles this file on its own.
 */
export const IG_PATH = "/ig";
/** Links JSON + page: a published reel shows up in at most 5 minutes, as before. */
export const IG_LINKS_SECONDS = 60;
export const IG_PAGE_SECONDS = 240;
export const IG_LINKS_KEY = "https://roteirosc.com.br/__cache/ig-links-v1";
const pageKey = (version: string) => `https://roteirosc.com.br/__cache/ig-page/${encodeURIComponent(version)}`;
/** The visitor's Cache-Control, kept aside: the stored copy needs its own max-age. */
const VISITOR_CACHE_CONTROL = "x-ig-cache-control";

export type IgPageDeps = {
  render: (request: Request) => Promise<Response>;
  cache: Pick<Cache, "match" | "put"> | undefined;
  /** The deployed version: a new deploy never serves HTML that points to the previous build's files. */
  version: string | undefined;
  waitUntil: (work: Promise<unknown>) => void;
};

/** A plain page view of /ig. Client navigation (RSC), HEAD and POST go to Next as always. */
export function isIgPageView(request: Request): boolean {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  return url.pathname === IG_PATH && !url.searchParams.has("_rsc") && !request.headers.has("rsc") && !request.headers.has("next-action");
}

function forVisitor(stored: Response): Response {
  const headers = new Headers(stored.headers);
  headers.set("cache-control", headers.get(VISITOR_CACHE_CONTROL) ?? "private, no-store");
  headers.delete(VISITOR_CACHE_CONTROL);
  headers.delete("age");
  return new Response(stored.body, { status: stored.status, headers });
}

export async function serveIgPage(request: Request, { render, cache, version, waitUntil }: IgPageDeps): Promise<Response> {
  if (!cache || !version) return render(request);
  const key = pageKey(version);
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return forVisitor(hit);

  // Rendered without the visitor's query and cookies, so nothing of one visit reaches the next one.
  const url = new URL(request.url);
  url.search = "";
  const headers = new Headers(request.headers);
  headers.delete("cookie");
  const response = await render(new Request(url, { headers }));
  if (response.status !== 200 || response.headers.has("set-cookie")) return response;

  const copy = response.clone();
  waitUntil(
    (async () => {
      const body = await copy.arrayBuffer();
      // source.ts stores the links only when GitHub answered: without them this is the fallback page, never kept.
      if (!(await cache.match(IG_LINKS_KEY))) return;
      const stored = new Headers(copy.headers);
      stored.set(VISITOR_CACHE_CONTROL, stored.get("cache-control") ?? "private, no-store");
      stored.set("cache-control", `max-age=${IG_PAGE_SECONDS}`);
      stored.delete("vary");
      await cache.put(key, new Response(body, { status: 200, headers: stored }));
    })().catch(() => undefined),
  );
  return response;
}
