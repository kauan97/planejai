/**
 * The panel's video player in production (preview.ts playableUrl): one asset of our `social-media` release, with the
 * right Content-Type and the player's Range, because GitHub's application/octet-stream + attachment leaves Safari on
 * the iPhone with a broken player (18/12/2026). Logged-in only; never fetches anything outside the release.
 *
 * Served by worker.ts before OpenNext (20/12/2026): through the Next route handler, the video body went chunk by chunk
 * through OpenNext's Node stream layer, and a 30–56 MB reel blew the free plan's CPU limit (Error 1102). Returned
 * straight from the Worker, the upstream body is piped natively by the runtime, with no JS per chunk.
 * No Next or zod imports here: worker.ts bundles this file on its own.
 */
import { SESSION_COOKIE, verifySession } from "./auth";
import { sessionKeyFor, type GenDb } from "./session-gen";

/** Where `social stage` uploads the media (cli.ts RELEASE_TAG). Keep in step with github.ts REPO_OWNER/REPO_NAME. */
export const RELEASE_BASE = "https://github.com/kauan97/planejai/releases/download/social-media/";
export const RELEASE_PATH = "/admin/release/";
const ASSET = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;
const TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime" };

/** The asset name of a URL in our release, or null for anything else (the proxy never fetches other hosts). */
export function releaseAsset(url: string): string | null {
  if (!url.startsWith(RELEASE_BASE)) return null;
  const name = url.slice(RELEASE_BASE.length);
  return ASSET.test(name) ? name : null;
}

export function cookieValue(header: string | null, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return undefined;
}

/** `db`: the generation of the sessions (session-gen.ts); without it, the key alone. */
export type ReleaseProxyDeps = { sessionKey: string | undefined; db?: GenDb; fetch: typeof fetch; now: number; cookieName?: string };

/** The response for GET /admin/release/<asset>. */
export async function serveReleaseAsset(request: Request, deps: ReleaseProxyDeps): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
  const session = cookieValue(request.headers.get("cookie"), deps.cookieName ?? SESSION_COOKIE);
  if (!(await verifySession(await sessionKeyFor(deps.sessionKey, deps.db), session, deps.now))) return new Response(null, { status: 403 });
  const path = new URL(request.url).pathname;
  const asset = path.startsWith(RELEASE_PATH) ? releaseAsset(RELEASE_BASE + path.slice(RELEASE_PATH.length)) : null;
  const type = asset ? TYPES[asset.split(".").pop()!.toLowerCase()] : undefined;
  if (!asset || !type) return new Response(null, { status: 404 });
  const range = request.headers.get("range");
  const upstream = await deps.fetch(RELEASE_BASE + asset, { method: request.method, headers: range ? { range } : {}, redirect: "follow" });
  if (!upstream.ok && upstream.status !== 416) {
    await upstream.body?.cancel();
    return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  }
  const headers = new Headers({ "content-type": type, "accept-ranges": "bytes", "cache-control": "private, no-store" });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(request.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers });
}
