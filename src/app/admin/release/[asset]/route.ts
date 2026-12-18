/**
 * The panel's video player in production (preview.ts playableUrl): streams one asset of our `social-media` release
 * with the right Content-Type and the player's Range, because GitHub's application/octet-stream + attachment leaves
 * Safari on the iPhone with a broken player. Logged-in only; never fetches anything outside the release.
 */
import { RELEASE_BASE, releaseAsset } from "@/admin/preview";
import { isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

const TYPES: Record<string, string> = { mp4: "video/mp4", mov: "video/quicktime" };

export async function GET(request: Request, { params }: { params: Promise<{ asset: string }> }): Promise<Response> {
  if (!(await isLoggedIn())) return new Response(null, { status: 403 });
  const asset = releaseAsset(RELEASE_BASE + (await params).asset);
  const type = asset ? TYPES[asset.split(".").pop()!.toLowerCase()] : undefined;
  if (!asset || !type) return new Response(null, { status: 404 });
  const range = request.headers.get("range");
  const upstream = await fetch(RELEASE_BASE + asset, { headers: range ? { range } : {}, redirect: "follow" });
  if (!upstream.ok && upstream.status !== 416) return new Response(null, { status: upstream.status === 404 ? 404 : 502 });
  const headers = new Headers({ "content-type": type, "accept-ranges": "bytes", "cache-control": "private, no-store" });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
