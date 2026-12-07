import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1 } from "../evento/event";
import { GUIDE_VOTE_PRUNE, GUIDE_VOTE_UPSERT, readGuideVote } from "./vote";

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
      await db.prepare(GUIDE_VOTE_UPSERT).bind(new Date().toISOString().slice(0, 10), vote.path, vote.kind).run();
      if (Math.random() < 0.01) await db.prepare(GUIDE_VOTE_PRUNE).bind().run();
    }
  } catch {
    // A vote never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
