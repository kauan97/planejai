import { NextResponse } from "next/server";
import { readPostForm, unapprovalBlocker } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { dispatchDecision } from "@/admin/github";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { addActivity, recentDecision } from "@/admin/store";

export const dynamic = "force-dynamic";

/** "Voltar para revisão": an approved post not published yet leaves the publishing queue (aprovar-social.yml, acao voltar). */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const ref = readPostForm(await request.formData());
  if (!ref || !env.DB) return new Response("pedido inválido", { status: 400 });
  const go = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post) return go("erro=post");
  if (unapprovalBlocker(post, ref.revision)) return go("erro=voltar");
  const now = new Date();
  const local = localQueueRoot(env) !== null;
  if ((await recentDecision(env.DB, ref.id, now))?.kind !== "desaprovacao") {
    try {
      if (!local) await dispatchDecision(fetch, env.ADMIN_GITHUB_TOKEN ?? "", ref.id, ref.revision, "voltar");
    } catch {
      return go("erro=github");
    }
    await addActivity(env.DB, { postId: ref.id, revision: ref.revision, kind: "desaprovacao" }, now);
  }
  return go(local ? "ok=voltou-local" : "ok=voltou");
}
