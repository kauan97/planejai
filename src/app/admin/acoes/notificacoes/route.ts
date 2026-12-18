import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { markBellSeen } from "@/admin/notifications";

export const dynamic = "force-dynamic";

/** "Marcar tudo como visto" in the bell. Back to the page it came from (same-site Referer), else the queue. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  if (env.DB) await markBellSeen(env.DB, new Date()).catch(() => undefined);
  const referer = request.headers.get("referer");
  const back = referer && new URL(referer).host === new URL(request.url).host ? new URL(referer).pathname : "/admin";
  return NextResponse.redirect(new URL(back.startsWith("/admin") ? back : "/admin", request.url), 303);
}
