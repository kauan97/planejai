/**
 * Ends every other admin session and keeps this one (26/12/2026): bumps the generation (session-gen.ts) and signs this
 * device's session again with the new key, keeping its expiry kind ("Mantenha-me conectado" or not).
 */
import { NextResponse } from "next/server";
import { sessionRemembered, signSession } from "./auth";
import { bumpSessionGen } from "./session-gen";
import { currentSessionKey, sessionCookieFor, sessionValue, type AdminEnv } from "./session";

export async function endOtherSessions(request: Request, env: AdminEnv, redirectTo: string): Promise<Response> {
  const cookie = sessionCookieFor(request);
  if (!env.DB || !cookie) return new Response(null, { status: 503 });
  const remember = sessionRemembered(await sessionValue(), Date.now());
  await bumpSessionGen(env.DB);
  const key = await currentSessionKey(env);
  if (!key) return new Response(null, { status: 503 });
  const session = await signSession(key, Date.now(), remember);
  const res = NextResponse.redirect(new URL(redirectTo, request.url), 303);
  res.cookies.set(cookie.name, session.value, { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", ...(session.maxAge ? { maxAge: session.maxAge } : {}) });
  return res;
}
