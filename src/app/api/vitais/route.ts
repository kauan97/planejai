import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { D1 } from "../evento/event";
import { readVital, VITALS_PRUNE, VITALS_UPSERT } from "./vitals";
import { brDay } from "@/app/api/day";

/** Core Web Vitals in the field: adds 1 to today's bucket (vitals). Stores nothing about the person. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const vital = readVital(body, request.headers, new URL(request.url).host);
  if (!vital) return new Response(null, { status: 204 });
  try {
    const db = (getCloudflareContext().env as unknown as { DB?: D1 }).DB;
    if (db) {
      await db.prepare(VITALS_UPSERT).bind(brDay(), vital.metric, vital.page, vital.device, vital.upto).run();
      if (Math.random() < 0.01) await db.prepare(VITALS_PRUNE).bind().run();
    }
  } catch {
    // Measuring never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
