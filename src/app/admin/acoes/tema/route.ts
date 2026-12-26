import { NextResponse } from "next/server";
import { sameOrigin } from "@/admin/auth";
import { addOwnTheme, decideTheme, readThemeForm } from "@/admin/reel-themes";
import { adminEnv, isLoggedIn } from "@/admin/session";

export const dynamic = "force-dynamic";

/** /admin/temas: approve or refuse a suggested theme, or add one of his own (approved as written). */
export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request) || !(await isLoggedIn())) return new Response(null, { status: 403 });
  const env = adminEnv();
  if (!env.DB) return new Response("sem banco", { status: 500 });
  const go = (q: string, hash = "") => NextResponse.redirect(new URL(`/admin/temas?${q}${hash ? `#${hash}` : ""}`, request.url), 303);
  const form = readThemeForm(await request.formData());
  if (!form) return go("erro=texto");
  const now = new Date();
  if (form.acao === "novo") {
    const id = await addOwnTheme(env.DB, form.tema, form.nota, now);
    return go("ok=novo", `t${id}`);
  }
  const done = await decideTheme(env.DB, form.id, form.acao === "aprovar" ? "aprovado" : "recusado", form.nota, now);
  return done ? go(form.acao === "aprovar" ? "ok=aprovado" : "ok=recusado", "sugeridos") : go("erro=decidido", `t${form.id}`);
}
