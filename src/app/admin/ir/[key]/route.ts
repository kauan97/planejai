/** A bell item: marks it seen and opens the screen it is about (notifications.ts). */
import { NextResponse } from "next/server";
import { openBellItem } from "@/admin/notifications";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }): Promise<Response> {
  if (!(await isLoggedIn())) return NextResponse.redirect(new URL("/admin/entrar", request.url), 303);
  const env = adminEnv();
  const key = (await params).key;
  const to = env.DB && /^[a-z0-9-]{1,20}$/.test(key) ? await openBellItem(env.DB, key, new Date()).catch(() => "/admin") : "/admin";
  return NextResponse.redirect(new URL(to, request.url), 303);
}
