import { NextResponse } from "next/server";
import { readPostForm, readRequest } from "@/admin/actions";
import { sameOrigin } from "@/admin/auth";
import { loadQueue } from "@/admin/queue-source";
import { adminEnv, isLoggedIn } from "@/admin/session";
import { addActivity } from "@/admin/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  const form = await request.formData();
  const ref = readPostForm(form);
  if (!ref || !env.DB) return new Response("pedido inválido", { status: 400 });
  const go = (q: string) => NextResponse.redirect(new URL(`/admin/post/${ref.id}?${q}`, request.url), 303);
  const post = (await loadQueue(env)).find((i) => i.id === ref.id)?.post;
  if (!post || (post.status !== "pendente" && post.status !== "aprovado")) return go("erro=post");
  const req = readRequest(form, post);
  if (!req) return go("erro=pedido");
  await addActivity(env.DB, { postId: ref.id, revision: ref.revision, kind: "alteracao", target: req.target, body: req.body }, new Date());
  return go("ok=pedido");
}
