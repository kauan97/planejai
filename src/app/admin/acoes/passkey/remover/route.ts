import { sameOrigin } from "@/admin/auth";
import { endOtherSessions } from "@/admin/end-others";
import { removePasskey } from "@/admin/passkey";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** "Remover" in /admin/acesso: that device no longer logs in with Face ID, and any session it still had ends too. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = await request.formData().catch(() => null);
  const id = String(form?.get("id") ?? "");
  if (!env.DB || !id) return new Response(null, { status: 400 });
  await removePasskey(env.DB, id);
  return endOtherSessions(request, env, "/admin/acesso?removido=1");
}
