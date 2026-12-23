import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { cancelRequest, createRequest, readRequestForm, replyToRequest } from "@/admin/claude-requests";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** /admin/pedidos: a new request, a reply in its thread, or calling off one still in the queue. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  if (!env.DB) return new Response("sem banco", { status: 500 });
  const go = (q: string, hash = "novo") => NextResponse.redirect(new URL(`/admin/pedidos?${q}#${hash}`, request.url), 303);
  const form = readRequestForm(await request.formData());
  if (!form) return go("erro=texto");
  const now = new Date();
  if (form.acao === "novo") {
    const id = await createRequest(env.DB, form.body, form.deploy, now);
    return go("ok=enviado", `p${id}`);
  }
  if (form.acao === "responder") return (await replyToRequest(env.DB, form.id, form.body, form.deploy, now)) ? go("ok=respondido", `p${form.id}`) : go("erro=fechado", `p${form.id}`);
  return (await cancelRequest(env.DB, form.id, now)) ? go("ok=cancelado", `p${form.id}`) : go("erro=fechado", `p${form.id}`);
}
