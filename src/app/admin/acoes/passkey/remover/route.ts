import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { removePasskey } from "@/admin/passkey";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** "Remover" in /admin/acesso: that device no longer logs in with Face ID. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = await request.formData().catch(() => null);
  const id = String(form?.get("id") ?? "");
  if (env.DB && id) await removePasskey(env.DB, id);
  return NextResponse.redirect(new URL("/admin/acesso?removido=1", request.url), 303);
}
