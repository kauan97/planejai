import { sameOrigin } from "@/admin/auth";
import { consumeChallenge, expectedFor, passkeyName, savePasskey, verifyRegistration } from "@/admin/passkey";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** Stores this device's Face ID key. Only with a session: a passkey is added by someone already in. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  if (!env.DB) return Response.json({ erro: "config" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { id, attestationObject, clientDataJSON, nome } = body ?? {};
  if (typeof id !== "string" || typeof attestationObject !== "string" || typeof clientDataJSON !== "string") return new Response(null, { status: 400 });
  try {
    const reg = await verifyRegistration({ id, attestationObject, clientDataJSON }, expectedFor(request));
    if (!(await consumeChallenge(env.DB, reg.challenge, "cadastro", Date.now()))) return Response.json({ erro: "expirou" }, { status: 400 });
    await savePasskey(env.DB, { id: reg.id, publicKey: reg.publicKey, signCount: reg.signCount, name: passkeyName(nome) }, new Date());
    return Response.json({ ok: true });
  } catch {
    return Response.json({ erro: "invalido" }, { status: 400 });
  }
}
