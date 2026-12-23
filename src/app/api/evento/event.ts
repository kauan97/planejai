import { DESTINATION_IDS } from "@/data/destinations";
import { EVENTS, type TrackEvent } from "@/app/(pt)/(app)/_ui/track";
import { readPlaces, readSummary, TRIP_ID, type TripSummary } from "./trips";
import { isGuidePath } from "../guia/vote";

/** Validation of a funnel beacon (route.ts). Kept out of the route file: a route may only export handlers. */
export type D1 = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } } };

export const UPSERT = "INSERT INTO events (day, event, destino, via, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, event, destino, via) DO UPDATE SET n = n + 1";

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i;

/** The event as stored, or null when the request is not a counted step from this site. */
/** Booking clicks by type and program ("hospedagem-booking"): which offers people use. */
export const CLICK_UPSERT = "INSERT INTO clicks (day, detail, destino, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, detail, destino) DO UPDATE SET n = n + 1";

/** Same-site request from a person (not a bot): shared by every write route (evento, reporte, link, avaliacao). */
export function fromThisSite(headers: Headers, siteHost: string): boolean {
  const origin = headers.get("origin");
  const sameSite = headers.get("sec-fetch-site");
  if (origin ? new URL(origin).host !== siteHost : sameSite !== null && sameSite !== "same-origin") return false;
  return !BOT.test(headers.get("user-agent") ?? "");
}

export type ReadEvent = {
  event: TrackEvent;
  destino: string;
  via: string;
  detail: string | null;
  /** The tab's itinerary (trips.id), on roteiro / pdf / compartilhar / salvar / reserva. */
  rid: string | null;
  /** roteiro only: the last guide opened in the tab before it (a published guide path), or null. */
  guide: string | null;
  /** inicio and roteiro only: the 30-day visitor code (track.ts visitorId), for unique people in the admin. */
  visitor: string | null;
  /** roteiro only: the whitelisted summary (trips.ts). */
  summary: TripSummary | null;
  /** roteiro and pdf: the place ids of the itinerary, for the ranking. */
  places: string[];
};

export function readEvent(body: unknown, headers: Headers, siteHost: string): ReadEvent | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { e, destino, via, d, rid, t, p, v: visitor, g } = body as Record<string, unknown>;
  if (!EVENTS.includes(e as TrackEvent)) return null;
  const dest = typeof destino === "string" && (DESTINATION_IDS as readonly string[]).includes(destino) ? destino : destino === "auto" ? "auto" : "-";
  const v = typeof via === "string" && /^[a-z0-9._-]{1,40}$/.test(via) ? via : "direto";
  const detail =
    typeof d !== "string"
      ? null
      : e === "reserva" && /^(hospedagem|voo|onibus|passeio|carro|esim)-[a-z0-9-]{2,30}$/.test(d)
        ? d
        : e === "roteiro" && /^tempo-(0-1|1-2|2-5|5-mais)$/.test(d)
          ? d
          : e === "guia" && /^guia-[a-z0-9-]{2,60}$/.test(d)
            ? d
            : (e === "quiz" && /^pergunta-[1-9]$/.test(d)) || (e === "escolha" && /^versao-[1-4]$/.test(d))
            ? d
            : null;
  const tripId = typeof rid === "string" && TRIP_ID.test(rid) ? rid : null;
  return {
    event: e as TrackEvent,
    destino: dest,
    via: v,
    detail,
    rid: tripId,
    visitor: ((tripId && e === "roteiro") || e === "inicio") && typeof visitor === "string" && TRIP_ID.test(visitor) ? visitor : null,
    guide: tripId && e === "roteiro" && isGuidePath(g) ? g : null,
    summary: tripId && e === "roteiro" ? readSummary(t) : null,
    places: tripId && (e === "roteiro" || e === "pdf") ? readPlaces(p) : [],
  };
}

