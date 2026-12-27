import { NextResponse } from "next/server";
import { deviceTag, sameOrigin, signSession } from "@/admin/auth";
import { assertionChallenge, consumeChallenge, expectedFor, findPasskey, touchPasskey, verifyAssertion } from "@/admin/passkey";
import { adminEnv, currentSessionKey, sessionCookieFor } from "@/admin/session";
import { loginLocked, recordLoginFailure } from "@/admin/store";

export const dynamic = "force-dynamic";

/**
 * Login with Face ID: the same session cookie as the password, under the same failure lock (store.ts).
 * Answers JSON; the page goes to /admin itself.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const env = adminEnv();
  const cookie = sessionCookieFor(request);
  if (!cookie) return new Response(null, { status: 403 });
  if (!env.DB || !env.ADMIN_SESSION_KEY) return Response.json({ erro: "config" }, { status: 503 });
  const now = new Date();
  const device = await deviceTag(env.ADMIN_SESSION_KEY, request.headers.get("cf-connecting-ip"));
  if (await loginLocked(env.DB, now, device)) return Response.json({ erro: "bloqueado" }, { status: 429 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { id, authenticatorData, clientDataJSON, signature, manter } = body ?? {};
  if (typeof id !== "string" || typeof authenticatorData !== "string" || typeof clientDataJSON !== "string" || typeof signature !== "string") {
    return new Response(null, { status: 400 });
  }
  const input = { id, authenticatorData, clientDataJSON, signature };
  const expected = expectedFor(request);
  try {
    // The challenge goes first, whatever comes next: one answer, one try.
    if (!(await consumeChallenge(env.DB, assertionChallenge(input, expected), "entrar", now.getTime()))) throw new Error("challenge");
    const stored = await findPasskey(env.DB, id);
    if (!stored) throw new Error("unknown key");
    await touchPasskey(env.DB, id, await verifyAssertion(input, stored, expected), now);
  } catch {
    await recordLoginFailure(env.DB, now, device);
    return Response.json({ erro: "invalido" }, { status: 401 });
  }
  const key = await currentSessionKey(env);
  if (!key) return new Response(null, { status: 503 });
  const session = await signSession(key, now.getTime(), manter === true);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(cookie.name, session.value, { httpOnly: true, secure: cookie.secure, sameSite: "strict", path: "/", ...(session.maxAge ? { maxAge: session.maxAge } : {}) });
  return res;
}
