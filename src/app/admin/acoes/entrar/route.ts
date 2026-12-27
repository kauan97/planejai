import { NextResponse } from "next/server";
import { checkLogin, deviceTag, sameOrigin, signSession } from "@/admin/auth";
import { adminEnv, currentSessionKey, passwordLoginEnabled, sessionCookieFor } from "@/admin/session";
import { loginLocked, recordLoginFailure } from "@/admin/store";

export const dynamic = "force-dynamic";

const back = (request: Request, path: string) => NextResponse.redirect(new URL(path, request.url), 303);

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const env = adminEnv();
  const now = new Date();
  const cookie = sessionCookieFor(request);
  if (!cookie) return new Response(null, { status: 403 });
  if (!env.DB || !env.ADMIN_SESSION_KEY) return back(request, "/admin/entrar?erro=config");
  // With a Face ID registered, production has no password login (26/12/2026): src/admin/recovery.ts.
  if (!(await passwordLoginEnabled(env))) return back(request, "/admin/entrar?erro=senha");
  const device = await deviceTag(env.ADMIN_SESSION_KEY, request.headers.get("cf-connecting-ip"));
  if (await loginLocked(env.DB, now, device)) return back(request, "/admin/entrar?erro=bloqueado");
  const form = await request.formData().catch(() => null);
  if (!form) return new Response(null, { status: 400 });
  const user = String(form.get("usuario") ?? "").slice(0, 100);
  const password = String(form.get("senha") ?? "").slice(0, 200);
  if (!(await checkLogin(user, password, { hash: env.ADMIN_PASSWORD_HASH, plain: env.ADMIN_PASSWORD }))) {
    await recordLoginFailure(env.DB, now, device);
    // A wrong password also ends any session this device still had: otherwise the login page, seeing the old
    // cookie, sent the person straight to the panel and the wrong password looked accepted (24/12/2026).
    const res = back(request, "/admin/entrar?erro=1");
    res.cookies.set(cookie.name, "", { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", maxAge: 0 });
    return res;
  }
  const key = await currentSessionKey(env);
  if (!key) return new Response(null, { status: 503 });
  const session = await signSession(key, now.getTime(), form.get("manter") === "1");
  const res = back(request, "/admin");
  res.cookies.set(cookie.name, session.value, { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", ...(session.maxAge ? { maxAge: session.maxAge } : {}) });
  return res;
}
