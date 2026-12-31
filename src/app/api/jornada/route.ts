import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import { countWritten, journeyFull, type CeilingDb } from "./ceiling";
import { JOURNEY_INSERT, JOURNEY_PRUNE, readJourney } from "./journey";

/** Journey history beacon (journey.ts): one row per event, 12 months. Never fails for the person: over the limit
 *  per connection (JOURNEY_LIMIT, wrangler.jsonc) or over the table's daily ceiling (ceiling.ts) the events are
 *  dropped with a 429 that the beacon ignores. */
export const dynamic = "force-dynamic";

type Stmt = { bind: (...v: unknown[]) => Stmt; run: () => Promise<unknown> };
type Db = { prepare: (sql: string) => Stmt; batch?: (s: Stmt[]) => Promise<unknown> };

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const rows = readJourney(body, request.headers, new URL(request.url).host);
  if (!rows.length) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: Db } & WriteLimits;
    if (await overLimit(env.JOURNEY_LIMIT, request.headers, rows.length)) return new Response(null, { status: 429 });
    const db = env.DB;
    if (db) {
      if (await journeyFull(db as unknown as CeilingDb)) return new Response(null, { status: 429 });
      const stmts = rows.map((r) => db.prepare(JOURNEY_INSERT).bind(r.visitor, r.tab, r.eid, r.rid, r.at, r.kind, r.page, r.detail, r.q, r.summary));
      if (db.batch) await db.batch(stmts);
      else for (const s of stmts) await s.run();
      countWritten(rows.length);
      if (Math.random() < 0.02) await db.prepare(JOURNEY_PRUNE).run();
    }
  } catch {}
  return new Response(null, { status: 204 });
}
