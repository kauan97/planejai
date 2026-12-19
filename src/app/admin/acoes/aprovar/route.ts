import { NextResponse } from "next/server";
import { approvalBlocker, readPostForm, readSchedule } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { dispatchDecision } from "@/admin/github";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { addActivity, recentDecision } from "@/admin/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = await request.formData();
  const ref = readPostForm(form);
  if (!ref || !env.DB) return new Response("pedido inválido", { status: 400 });
  const go = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post) return go("erro=post");
  if (approvalBlocker(post, ref.revision)) return go("erro=aprovar");
  const now = new Date();
  const schedule = readSchedule(form, post, now);
  if (!schedule) return go("erro=horario");
  // A double tap, or a reload of the result page, must not dispatch twice.
  if ((await recentDecision(env.DB, ref.id, now))?.kind !== "aprovacao") {
    const local = localQueueRoot(env) !== null;
    try {
      if (!local) await dispatchDecision(fetch, env.ADMIN_GITHUB_TOKEN ?? "", ref.id, ref.revision, "aprovar", schedule.publishAt);
    } catch {
      return go("erro=github");
    }
    // body: the time it will go out, for the history.
    await addActivity(env.DB, { postId: ref.id, revision: ref.revision, kind: "aprovacao", body: schedule.publishAt ?? post.publishAt }, now);
  }
  return go(localQueueRoot(env) ? "ok=aprovado-local" : form.get("agora") !== null ? "ok=aprovado-agora" : "ok=aprovado");
}
