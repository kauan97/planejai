import { DESTINATION_IDS } from "@/data/destinations";
import { EVENTS, UNCOUNTED_VIA, type TrackEvent } from "@/app/(pt)/(app)/_ui/track";
import { CONTACT_PLACES } from "@/app/(pt)/(app)/_ui/whatsapp";
import { FORM_CARDS, readPlaces, readSummary, stepOf, TRIP_ID, type FormStep, type TripSummary } from "./trips";
import { isGuidePath } from "../guia/vote";

/** Validation of a funnel beacon (route.ts). Kept out of the route file: a route may only export handlers. */
export type D1 = { prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } } };

/** Longer than this from the form is another visit, not the same sitting. */
export const MAX_STEP_SECS = 6 * 3600;

export const UPSERT = "INSERT INTO events (day, event, destino, via, n) VALUES (?1, ?2, ?3, ?4, 1) ON CONFLICT (day, event, destino, via) DO UPDATE SET n = n + 1";

/** Also used by /i/<sight>, which counts on the server. */
export const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|facebookexternalhit|whatsapp/i;

/** The event as stored, or null when the request is not a counted step from this site. */
/** Booking clicks by type and program ("hospedagem-booking"): which offers people use. */
/** A registered lodging's card (docs/desenho-hospedagem-cadastrada.md): shown, or which button was tapped. */
export const REGISTERED_DETAIL = /^[a-z0-9]+(-[a-z0-9]+){0,8}-(exibida|whatsapp|anuncio|ficar)$/;
export const CLICK_UPSERT = "INSERT INTO clicks (day, detail, destino, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, detail, destino) DO UPDATE SET n = n + 1";

/** "null" (a sandboxed frame, a file) or garbage is another site, not a 500 (audit, 24/12/2026). */
function originHost(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

/** Same-site request from a person (not a bot): shared by every write route (evento, reporte, link, avaliacao). */
export function fromThisSite(headers: Headers, siteHost: string): boolean {
  const origin = headers.get("origin");
  const sameSite = headers.get("sec-fetch-site");
  if (origin ? originHost(origin) !== siteHost : sameSite !== null && sameSite !== "same-origin") return false;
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
  /** inicio, the steps after it (stepOf) and roteiro: the 30-day visitor code (track.ts visitorId), for unique people in the admin. */
  visitor: string | null;
  /** The form step this event marks (funnel per person, 23/12/2026), or null. */
  step: FormStep | null;
  /** On a step: whole seconds since the form was opened in the tab, or null (shared link, no form). */
  secs: number | null;
  /** roteiro only: the whitelisted summary (trips.ts). */
  summary: TripSummary | null;
  /** roteiro and pdf: the place ids of the itinerary, for the ranking. */
  places: string[];
};

export function readEvent(body: unknown, headers: Headers, siteHost: string): ReadEvent | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { e, destino, via, d, rid, t, p, v: visitor, g, s: secs } = body as Record<string, unknown>;
  if (!EVENTS.includes(e as TrackEvent)) return null;
  const dest = typeof destino === "string" && (DESTINATION_IDS as readonly string[]).includes(destino) ? destino : destino === "auto" ? "auto" : "-";
  const v = typeof via === "string" && /^[a-z0-9._-]{1,40}$/.test(via) ? via : "direto";
  if (v === UNCOUNTED_VIA) return null; // the business's own look at its itinerary: not a traveler
  const detail =
    typeof d !== "string"
      ? null
      : e === "reserva" && /^(hospedagem|voo|onibus|passeio|carro|esim|seguro)-[a-z0-9-]{2,30}$/.test(d)
        ? d
        : e === "roteiro" && /^tempo-(0-1|1-2|2-5|5-mais)$/.test(d)
          ? d
          : e === "guia" && /^guia-[a-z0-9-]{2,60}$/.test(d)
            ? d
            : e === "whatsapp" && (CONTACT_PLACES as readonly string[]).includes(d)
            ? d
            : e === "cadastrada" && REGISTERED_DETAIL.test(d)
            ? d
            : e === "formulario" && (FORM_CARDS as readonly string[]).includes(d)
            ? d
            : (e === "quiz" && /^pergunta-[1-9]$/.test(d)) || (e === "escolha" && /^versao-[1-4](-barata)?$/.test(d))
            ? d
            : null;
  const tripId = typeof rid === "string" && TRIP_ID.test(rid) ? rid : null;
  return {
    event: e as TrackEvent,
    destino: dest,
    via: v,
    detail,
    rid: tripId,
    visitor: (e === "roteiro" ? !!tripId : e === "inicio" || stepOf(e as TrackEvent, detail) !== null) && typeof visitor === "string" && TRIP_ID.test(visitor) ? visitor : null,
    step: stepOf(e as TrackEvent, detail),
    secs: stepOf(e as TrackEvent, detail) && typeof secs === "number" && Number.isInteger(secs) && secs >= 0 && secs <= MAX_STEP_SECS ? secs : null,
    guide: tripId && e === "roteiro" && isGuidePath(g) ? g : null,
    summary: tripId && e === "roteiro" ? readSummary(t) : null,
    places: tripId && (e === "roteiro" || e === "pdf") ? readPlaces(p) : [],
  };
}

