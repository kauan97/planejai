import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { mailBusiness, readMailForm } from "@/admin/business-mail";
import { adminEnv, isLoggedIn } from "@/admin/session";
import type { MailEnv } from "@/app/api/negocio/email";

export const dynamic = "force-dynamic";

/** A card of /admin/negocios: "Enviar e-mail de aprovação" or "Reenviar" the received one. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv() as ReturnType<typeof adminEnv> & MailEnv;
  const action = readMailForm(await request.formData());
  if (!action || !env.DB) return new Response("pedido inválido", { status: 400 });
  const status = await mailBusiness(env.DB, env, new URL(request.url).host, action, new Date());
  const ok = status === "enviado" ? "email-enviado" : status ? "email-nao-enviado" : "email-indisponivel";
  return NextResponse.redirect(new URL(`/admin/negocios?ver=aprovado&ok=${ok}#n${action.id}`, request.url), 303);
}
