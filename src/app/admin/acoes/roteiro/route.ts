import { NextResponse } from "next/server";
import { readPostForm, scriptApprovalBlocker } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { dispatchDecision } from "@/admin/github";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { addActivity, recentDecision, SCRIPT_TARGET } from "@/admin/store";

export const dynamic = "force-dynamic";

/**
 * "Aprovar roteiro e imagens": first review of an automatic reel (aprovar-social.yml, acao roteiro). The watcher of
 * the automation session sees the phase roteiro-ok and the Claude renders the final version with the Gemini voice.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const ref = readPostForm(await request.formData());
  if (!ref || !env.DB) return new Response("pedido inválido", { status: 400 });
  const go = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post) return go("erro=post");
  if (scriptApprovalBlocker(post, ref.revision)) return go("erro=roteiro");
  const now = new Date();
  const local = localQueueRoot(env) !== null;
  // A double tap, or a reload of the result page, must not dispatch twice.
  if ((await recentDecision(env.DB, ref.id, now))?.kind !== "aprovacao") {
    try {
      if (!local) await dispatchDecision(fetch, env.ADMIN_GITHUB_TOKEN ?? "", ref.id, ref.revision, "roteiro");
    } catch {
      return go("erro=github");
    }
    await addActivity(env.DB, { postId: ref.id, revision: ref.revision, kind: "aprovacao", target: SCRIPT_TARGET }, now);
  }
  return go(local ? "ok=roteiro-local" : "ok=roteiro");
}
