import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import { LINK_SELECT } from "../link/link";
import { addFeed, cityName } from "../feed";
import { FEEDBACK_INSERT, FEEDBACK_PRUNE, readFeedback, tripOfQuery } from "./feedback";
import { TRIP_RATING } from "../evento/trips";

type D1Read = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown>; first<T>(): Promise<T | null> } } };

/** POST "Esse roteiro ajudou?": one row per rating (feedback). 204 when stored, 400 when refused, 429 over the limit per connection. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const fb = readFeedback(body, request.headers, new URL(request.url).host);
  if (!fb) return new Response(null, { status: 400 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1Read } & WriteLimits;
    if (await overLimit(env.FORM_LIMIT, request.headers, 1, "avaliacao")) return new Response(null, { status: 429 });
    const db = env.DB;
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
    // The full instant (UTC): the admin shows it in Brasília time, with hour and minute.
    const now = new Date().toISOString();
    await db.prepare(FEEDBACK_INSERT).bind(now, destino, dias, fb.nota, fb.texto, fb.publicavel ? 1 : 0, linkCode, fb.via, fb.sinal).run();
    if (Math.random() < 0.01) await db.prepare(FEEDBACK_PRUNE).bind().run();
    // The itinerary row of this tab, when the browser sent it (number only: the text stays in feedback).
    if (fb.rid) await db.prepare(TRIP_RATING).bind(fb.nota, fb.rid).run().catch(() => undefined);
    // Every rating rings the bell: they are rare and the ones with text may become testimonials.
    await addFeed(db, {
      kind: "avaliacao",
      dedupe: `avaliacao:${crypto.randomUUID()}`,
      title: `Avaliação ${fb.nota}★ · ${cityName(destino)}${dias ? `, ${dias} dias` : ""}`,
      detail: fb.texto ? fb.texto.slice(0, 140) : null,
      href: "/admin/interacoes#avaliacoes",
    });
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
