import { NextResponse } from "next/server";
import { readPostForm, readSchedule, unapprovalBlocker } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { dispatchDecision } from "@/admin/github";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { addActivity, recentDecision, RESCHEDULE_TARGET } from "@/admin/store";

export const dynamic = "force-dynamic";

/** "Mudar horário": an approved post not published yet gets a new time (aprovar-social.yml, acao reagendar). */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = await request.formData();
  const ref = readPostForm(form);
  if (!ref || !env.DB) return new Response("pedido inválido", { status: 400 });
  const go = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post) return go("erro=post");
  if (unapprovalBlocker(post, ref.revision)) return go("erro=reagendar");
  const now = new Date();
  const schedule = readSchedule(form, post, now);
  if (!schedule) return go("erro=horario");
  if (!schedule.publishAt) return go("ok=mesmo-horario");
  const local = localQueueRoot(env) !== null;
  const last = await recentDecision(env.DB, ref.id, now);
  // A double tap, or a reload of the result page, must not dispatch twice.
  if (!(last?.kind === "aprovacao" && last.target === RESCHEDULE_TARGET && last.body === schedule.publishAt)) {
    try {
      if (!local) await dispatchDecision(fetch, env.ADMIN_GITHUB_TOKEN ?? "", ref.id, ref.revision, "reagendar", schedule.publishAt);
    } catch {
      return go("erro=github");
    }
    // Stored as an approval aimed at "Horário" (the table's kinds are fixed): the history reads it as a time change.
    await addActivity(env.DB, { postId: ref.id, revision: ref.revision, kind: "aprovacao", target: RESCHEDULE_TARGET, body: schedule.publishAt }, now);
  }
  return go(local ? "ok=reagendado-local" : form.get("agora") !== null ? "ok=aprovado-agora" : "ok=reagendado");
}
