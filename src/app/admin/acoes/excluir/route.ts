import { NextResponse } from "next/server";
import { deletionBlocker, readPostForm } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { dispatchDecision } from "@/admin/github";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** "Excluir": a post not published yet is deleted, its folder and every release copy (aprovar-social.yml, acao excluir). */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const ref = readPostForm(await request.formData());
  if (!ref) return new Response("pedido inválido", { status: 400 });
  const back = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post) return back("erro=post");
  if (deletionBlocker(post, ref.revision)) return back("erro=excluir");
  if (localQueueRoot(env) !== null) return back("ok=excluido-local");
  try {
    // A double tap dispatches twice: the second run finds no folder and does nothing.
    await dispatchDecision(fetch, env.ADMIN_GITHUB_TOKEN ?? "", ref.id, ref.revision, "excluir");
  } catch {
    return back("erro=github");
  }
  return NextResponse.redirect(new URL(`/admin?excluido=${encodeURIComponent(ref.id)}`, request.url), 303);
}
