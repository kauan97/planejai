import { getCloudflareContext } from "@opennextjs/cloudflare";
import { brDay } from "@/app/api/day";
import { BOT, type D1 } from "@/app/api/evento/event";
import { TICKET_CLICK_PRUNE, TICKET_CLICK_UPSERT } from "@/app/api/ingresso/click";
import { overLimit, type WriteLimits } from "@/app/api/rate-limit";
import { validTickets } from "@/prototype/ticket-list";
import { TICKET_SOURCES, type TicketSource } from "@/prototype/tickets";

/**
 * /i/<sight>?de=story|reel|ig: our short link for the story sticker, the comments and /ig. It sends the person to the
 * seller with our affiliate link while the offer is valid, and to /ig when it is not (a story lives on in highlights).
 * Never indexed, never cached, and counting never holds the person back.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" };

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const url = new URL(request.url);
  const ticket = validTickets().find((t) => t.id === id);
  if (!ticket) return new Response(null, { status: 302, headers: { ...HEADERS, location: "/ig" } });
  const de = url.searchParams.get("de") as TicketSource;
  const source: TicketSource = TICKET_SOURCES.includes(de) ? de : "ig";
  const purpose = `${request.headers.get("sec-purpose") ?? ""} ${request.headers.get("purpose") ?? ""}`;
  const counted = !BOT.test(request.headers.get("user-agent") ?? "") && !purpose.includes("prefetch") && url.searchParams.get("interno") !== "1";
  if (counted) {
    try {
      const env = getCloudflareContext().env as unknown as { DB?: D1 } & WriteLimits;
      if (env.DB && !(await overLimit(env.BEACON_LIMIT, request.headers, 1, "ingresso"))) {
        await env.DB.prepare(TICKET_CLICK_UPSERT).bind(brDay(), ticket.id, ticket.offer.seller, source).run();
        if (Math.random() < 0.01) await env.DB.prepare(TICKET_CLICK_PRUNE).bind().run();
      }
    } catch {
      // The person goes on to the seller anyway.
    }
  }
  return new Response(null, { status: 302, headers: { ...HEADERS, location: ticket.offer.url } });
}
