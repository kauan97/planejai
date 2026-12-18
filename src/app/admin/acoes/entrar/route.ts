import { NextResponse } from "next/server";
import { checkLogin, sameOrigin, signSession } from "@/admin/auth";
import { adminEnv, sessionCookieFor } from "@/admin/session";
import { loginLocked, recordLoginFailure } from "@/admin/store";

export const dynamic = "force-dynamic";

const back = (request: Request, path: string) => NextResponse.redirect(new URL(path, request.url), 303);

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const env = adminEnv();
  const now = new Date();
  const cookie = sessionCookieFor(request);
  if (!cookie) return new Response(null, { status: 403 });
  if (!env.DB || !env.ADMIN_SESSION_KEY || !(env.ADMIN_PASSWORD_HASH || env.ADMIN_PASSWORD)) return back(request, "/admin/entrar?erro=config");
  if (await loginLocked(env.DB, now)) return back(request, "/admin/entrar?erro=bloqueado");
  const form = await request.formData();
  const user = String(form.get("usuario") ?? "").slice(0, 100);
  const password = String(form.get("senha") ?? "").slice(0, 200);
  if (!(await checkLogin(user, password, { hash: env.ADMIN_PASSWORD_HASH, plain: env.ADMIN_PASSWORD }))) {
    await recordLoginFailure(env.DB, now);
    return back(request, "/admin/entrar?erro=1");
  }
  const session = await signSession(env.ADMIN_SESSION_KEY, now.getTime());
  const res = back(request, "/admin");
  res.cookies.set(cookie.name, session.value, { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", maxAge: session.maxAge });
  return res;
}
