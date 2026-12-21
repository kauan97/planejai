import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1 } from "../evento/event";
import { addFeed, today } from "../feed";
import { GUIDE_VOTE_PRUNE, GUIDE_VOTE_UPSERT, readGuideVote } from "./vote";
import { brDay } from "@/app/api/day";

/** "Este guia ajudou?": adds 1 to today's count for the page and kind (guide_votes). */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const vote = readGuideVote(body, request.headers, new URL(request.url).host);
  if (!vote) return new Response(null, { status: 204 });
  try {
    const db = (getCloudflareContext().env as unknown as { DB?: D1 }).DB;
    if (db) {
      await db.prepare(GUIDE_VOTE_UPSERT).bind(brDay(), vote.path, vote.kind).run();
      if (Math.random() < 0.01) await db.prepare(GUIDE_VOTE_PRUNE).bind().run();
      // The admin bell: one row per guide × kind × day, with the count (tech lead, 18/12/2026).
      const label = vote.kind === "like" ? "Curtida" : vote.kind === "dislike" ? "Não curtiu" : "Compartilhamento";
      await addFeed(db, { kind: "curtida", dedupe: `curtida:${today()}:${vote.kind}:${vote.path}`, title: `${label} em guia`, detail: vote.path, href: "/admin/interacoes#guias" });
    }
  } catch {
    // A vote never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
