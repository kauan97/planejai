import { sameOrigin } from "@/admin/auth";
import { creationOptions, expectedFor, issueChallenge, listPasskeys, requestOptions } from "@/admin/passkey";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** The options for navigator.credentials: `{tipo: "cadastro"}` (logged in, a new device) or `{tipo: "entrar"}`. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const env = adminEnv();
  if (!env.DB) return Response.json({ erro: "config" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { tipo?: unknown } | null;
  const kind = body?.tipo === "cadastro" ? "cadastro" : body?.tipo === "entrar" ? "entrar" : null;
  if (!kind) return new Response(null, { status: 400 });
  if (kind === "cadastro" && !(await isLoggedIn())) return new Response(null, { status: 403 });
  const challenge = await issueChallenge(env.DB, kind, Date.now());
  if (!challenge) return Response.json({ erro: "ocupado" }, { status: 429 });
  const { rpId } = expectedFor(request);
  const options = kind === "cadastro" ? creationOptions(challenge, rpId, (await listPasskeys(env.DB)).map((p) => p.id)) : requestOptions(challenge, rpId);
  return Response.json(options, { headers: { "cache-control": "no-store" } });
}
