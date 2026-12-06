import { getCloudflareContext } from "@opennextjs/cloudflare";
import { LINK_SELECT } from "../link/link";
import { FEEDBACK_INSERT, FEEDBACK_PRUNE, readFeedback, tripOfQuery } from "./feedback";

type D1Read = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/** POST "Esse roteiro ajudou?": one row per rating (feedback). 204 when stored, 400 when refused. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const fb = readFeedback(body, request.headers, new URL(request.url).host);
  if (!fb) return new Response(null, { status: 400 });
  try {
    const db = (getCloudflareContext().env as unknown as { DB?: D1Read }).DB;
    if (!db) return new Response(null, { status: 503 });
    let { destino, dias } = fb;
    let linkCode = fb.linkCode;
    if (linkCode) {
      // The short link is the truth about what was rated (the /avaliar page only knows the code).
      const row = await db.prepare(LINK_SELECT).bind(linkCode).first<{ path: string; query: string }>();
      if (row) ({ destino, dias } = { ...tripOfQuery(row.query), ...(destino ? { destino } : {}), ...(dias ? { dias } : {}) });
      else linkCode = null;
    }
    if (!destino) return new Response(null, { status: 400 });
    const now = new Date().toISOString().slice(0, 10);
    await db.prepare(FEEDBACK_INSERT).bind(now, destino, dias, fb.nota, fb.texto, fb.publicavel ? 1 : 0, linkCode, fb.via, fb.sinal).run();
    if (Math.random() < 0.01) await db.prepare(FEEDBACK_PRUNE).bind().run();
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
