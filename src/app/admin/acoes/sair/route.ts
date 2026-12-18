import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { sessionCookieFor } from "@/admin/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const res = NextResponse.redirect(new URL("/admin/entrar", request.url), 303);
  const cookie = sessionCookieFor(request);
  if (cookie) res.cookies.set(cookie.name, "", { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", maxAge: 0 });
  return res;
}
