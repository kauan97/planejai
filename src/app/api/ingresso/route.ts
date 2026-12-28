import { getCloudflareContext } from "@opennextjs/cloudflare";
import { brDay } from "@/app/api/day";
import type { D1 } from "../evento/event";
import { overLimit, type WriteLimits } from "../rate-limit";
import { readTicketClick, TICKET_CLICK_PRUNE, TICKET_CLICK_UPSERT } from "./click";

/** A tap on a ticket button of the itinerary or of a guide: adds 1 to today's count. /i/<sight> counts its own. */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  let body: unknown = null;
  try {
    body = JSON.parse(await request.text());
  } catch {}
  const click = readTicketClick(body, request.headers, new URL(request.url).host);
  if (!click) return new Response(null, { status: 204 });
  try {
    const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
    if (await overLimit(env.BEACON_LIMIT, request.headers, 1, "ingresso")) return new Response(null, { status: 429 });
    if (env.DB) {
      await env.DB.prepare(TICKET_CLICK_UPSERT).bind(brDay(), click.place, click.seller, click.source).run();
      if (Math.random() < 0.01) await env.DB.prepare(TICKET_CLICK_PRUNE).bind().run();
    }
  } catch {
    // Counting never breaks anything for the person.
  }
  return new Response(null, { status: 204 });
}
