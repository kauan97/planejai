import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { decideBusiness, readBusinessForm } from "@/admin/business";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** A card of /admin/negocios: "Aprovar", "Recusar" (erases the contact) or "Voltar para novos". */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const action = readBusinessForm(await request.formData());
  if (!action || !env.DB) return new Response("pedido inválido", { status: 400 });
  await decideBusiness(env.DB, action, new Date(), env.FOTOS);
  const ok = { aprovar: "aprovado", recusar: "recusado", reabrir: "reaberto" }[action.acao];
  return NextResponse.redirect(new URL(`/admin/negocios?ok=${ok}`, request.url), 303);
}
