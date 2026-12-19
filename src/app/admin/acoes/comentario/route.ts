import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { dispatchReply } from "@/admin/github";
import { closeDraft, draftBlocker, draftById, markSendFailed, markSending, readDraftForm } from "@/admin/ig-comments";
import { localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** A draft card of /admin/comentarios: "Enviar" (reply, via responder-social.yml), "Já comentei" or "Descartar". */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = readDraftForm(await request.formData());
  if (!form || !env.DB) return new Response("pedido inválido", { status: 400 });
  const now = new Date();
  const go = (q: string, hash: string) => NextResponse.redirect(new URL(`/admin/comentarios?${q}#${hash}`, request.url), 303);
  const draft = await draftById(env.DB, form.id);
  const hash = draft?.kind === "comentario" ? "comentar" : "responder";
  if (draftBlocker(draft, form.acao, now)) return go("erro=fechado", hash);
  if (form.acao !== "enviar") {
    await closeDraft(env.DB, draft!, form.acao, now);
    return go(form.acao === "feito" ? "ok=feito" : "ok=descartado", hash);
  }
  await markSending(env.DB, form.id, form.body!, now);
  // Local panel test: nothing leaves the machine; the card shows "Enviando…" like in production.
  if (localQueueRoot(env) !== null) return go("ok=enviando-local", hash);
  try {
    await dispatchReply(fetch, env.ADMIN_GITHUB_TOKEN ?? "", form.id);
  } catch {
    await markSendFailed(env.DB, form.id, now);
    return go("erro=github", hash);
  }
  return go("ok=enviando", hash);
}
