import { TICKET_SIGHTS } from "@/prototype/ticket-list";
import { SELLER_LABEL, TICKET_SOURCES, type SellerId, type TicketSource } from "@/prototype/tickets";
import { fromThisSite } from "../evento/event";

/** A tap on a ticket link (migrations/0034_ticket_clicks.sql): a daily count per sight, seller and place of the tap. */
export const TICKET_CLICK_UPSERT = "INSERT INTO ticket_clicks (day, place, seller, source, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, place, seller, source) DO UPDATE SET n = n + 1";
/** Run on ~1% of writes. */
export const TICKET_CLICK_PRUNE = "DELETE FROM ticket_clicks WHERE day < date('now', '-13 months')";

export type TicketClick = { place: string; seller: SellerId; source: TicketSource };

/** The tap as stored, or null: a sight we list, a seller of that sight, a known source, from this site. */
export function readTicketClick(body: unknown, headers: Headers, siteHost: string): TicketClick | null {
  if (!fromThisSite(headers, siteHost) || !body || typeof body !== "object") return null;
  const { place, seller, source } = body as Record<string, unknown>;
  const sight = TICKET_SIGHTS.find((t) => t.id === place);
  if (!sight || typeof seller !== "string" || !Object.hasOwn(SELLER_LABEL, seller)) return null;
  if (!sight.sellers.some((s) => s.seller === seller) || !TICKET_SOURCES.includes(source as TicketSource)) return null;
  return { place: sight.id, seller: seller as SellerId, source: source as TicketSource };
}
