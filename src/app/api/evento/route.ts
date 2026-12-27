import { getCloudflareContext } from "@opennextjs/cloudflare";
import { overLimit, type WriteLimits } from "../rate-limit";
import { CLICK_UPSERT, readEvent, UPSERT, type D1 } from "./event";
import { isTripAction, recordStart, recordStep, recordTrip, recordTripAction, type TripDb } from "./trips";
import { brDay } from "@/app/api/day";

/**
 * Anonymous funnel counter (track.ts): adds 1 to today's count of event × destination × via in D1.
 * Stores nothing about the person (no IP or user agent); "inicio", the steps after it and "roteiro" may carry the 30-day visitor code. Requests from other sites and bots are dropped.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const ev = readEvent(body, request.headers, new URL(request.url).host);
  if (!ev) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
    if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "evento")) return new Response(null, { status: 429 });
    const db = env.DB;
    const day = brDay();
    if (db) await db.prepare(UPSERT).bind(day, ev.event, ev.destino, ev.via).run();
    if (db && ev.detail) await db.prepare(CLICK_UPSERT).bind(day, ev.detail, ev.destino).run();
    // Per itinerary (admin panel, 18/12/2026): only when the beacon carries the tab's itinerary id.
    if (db && ev.rid && ev.event === "roteiro" && ev.summary) await recordTrip(db as unknown as TripDb, { rid: ev.rid, destino: ev.destino, via: ev.via, summary: ev.summary, places: ev.places, visitor: ev.visitor, guide: ev.guide });
    else if (db && ev.event === "inicio" && ev.visitor) await recordStart(db as unknown as TripDb, ev.visitor);
    else if (db && ev.rid && isTripAction(ev.event)) await recordTripAction(db as unknown as TripDb, { rid: ev.rid, event: ev.event, destino: ev.destino, places: ev.places });
    // Funnel per person (23/12/2026): each step after the form, with the seconds since it was opened.
    if (db && ev.step && ev.visitor) await recordStep(db as unknown as TripDb, ev.step, ev.visitor, ev.secs);
  } catch {
    // Counting never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
