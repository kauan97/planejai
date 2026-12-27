import { NextResponse } from "next/server";
import { deviceTag, sameOrigin, signSession } from "@/admin/auth";
import { consumeRecovery } from "@/admin/recovery";
import { adminEnv, currentSessionKey, sessionCookieFor } from "@/admin/session";
import { loginLocked, recordLoginFailure } from "@/admin/store";

export const dynamic = "force-dynamic";

const back = (request: Request, path: string) => NextResponse.redirect(new URL(path, request.url), 303);

/** POST from /admin/recuperar: a live one-time token opens a plain 2 h session, to register a new Face ID. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const env = adminEnv();
  const cookie = sessionCookieFor(request);
  if (!cookie) return new Response(null, { status: 403 });
  if (!env.DB || !env.ADMIN_SESSION_KEY) return back(request, "/admin/entrar?erro=config");
  const now = new Date();
  const device = await deviceTag(env.ADMIN_SESSION_KEY, request.headers.get("cf-connecting-ip"));
  if (await loginLocked(env.DB, now, device)) return back(request, "/admin/entrar?erro=bloqueado");
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  if (!(await consumeRecovery(env.DB, String(form.get("t") ?? "").slice(0, 100), now.getTime()))) {
    await recordLoginFailure(env.DB, now, device);
    return back(request, "/admin/entrar?erro=link");
  }
  const key = await currentSessionKey(env);
  if (!key) return new Response(null, { status: 503 });
  const session = await signSession(key, now.getTime(), false);
  const res = back(request, "/admin/acesso?recuperado=1");
  res.cookies.set(cookie.name, session.value, { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/" });
  return res;
}
