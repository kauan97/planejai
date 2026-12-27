import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import type { D1 } from "../evento/event";
import { addFeed, today } from "../feed";
import { GUIDE_READ_PRUNE, GUIDE_READ_UPSERT, GUIDE_VOTE_PRUNE, GUIDE_VOTE_UPSERT, readGuideRead, readGuideVote } from "./vote";
import { brDay } from "@/app/api/day";

/** "Este guia ajudou?" (guide_votes) and the reading of a guide (guide_reads): adds 1 to today's count for the page and kind. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const host = new URL(request.url).host;
  const read = readGuideRead(body, request.headers, host);
  if (read) {
    try {
      const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
      if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "guia")) return new Response(null, { status: 429 });
      const db = env.DB;
      if (db) {
        await db.prepare(GUIDE_READ_UPSERT).bind(brDay(), read.path, read.kind).run();
        if (Math.random() < 0.01) await db.prepare(GUIDE_READ_PRUNE).bind().run();
      }
    } catch {
      // Counting never breaks anything for the person.
    }
    return new Response(null, { status: 204 });
  }
  const vote = readGuideVote(body, request.headers, host);
  if (!vote) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
    if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "guia")) return new Response(null, { status: 429 });
    const db = env.DB;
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
