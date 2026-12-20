/**
 * In production worker.ts answers /admin/release/* before OpenNext (release-proxy.ts explains why), so this route
 * only runs under `next dev`.
 */
import { SESSION_COOKIE, DEV_SESSION_COOKIE } from "@/admin/auth";
import { serveReleaseAsset } from "@/admin/release-proxy";
import { adminEnv } from "@/admin/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const dev = process.env.NODE_ENV === "development" && new URL(request.url).protocol === "http:";
  return serveReleaseAsset(request, { sessionKey: adminEnv().ADMIN_SESSION_KEY, fetch, now: Date.now(), cookieName: dev ? DEV_SESSION_COOKIE : SESSION_COOKIE });
}
