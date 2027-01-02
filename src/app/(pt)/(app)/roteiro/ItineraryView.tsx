"use client";

import { localToday } from "@/prototype/today";
import Link from "next/link";
import { flushSync } from "react-dom";
import { BOOK_SHINE_EVENT, RoteiroTour, TOUR_MENU_EVENT, useFirstTour } from "./RoteiroTour";
import {
  Fragment,
  memo,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
  type AnchorHTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import type {
  RuntimePhoto as Photo,
  RuntimePlace as Candidate,
} from "@/prototype/runtime";
import {
  addPins,
  arrivalPrice,
  originOf,
  buildItinerary,
  catalogOf,
  placeById,
  dayTripOffer,
  tourOffer,
  FREE_SLOT,
  movePins,
  moveTargets,
  pinsOf,
  roleFor,
  setSlotPins,
  ideaPins,
  buildVersions,
  categoryLabel,
  dayRouteUrl,
  directionsUrl,
  wazeUrl,
  encodePins,
  exampleRange,
  budgetFit,
  rangeLabel,
  fmt,
  lodgingPrice,
  mapsUrl,
  parsePins,
  placePrice,
  areaLabelOf,
  isAboutDrinks,
  kindLabelOf,
  regionLabelOf,
  destinationOf,
  townOf,
  townOfVersion,
  photoOf,
  reviewsUrl,
  swapPins,
  websiteOf,
  type ArrivalLeg,
  type CostLine,
  type Itinerary,
  type Version,
  type Pins,
  type PriceTag,
  type Slot,
  type Stop,
  itineraryCosts,
  includeOptions, cuisineOptions,
} from "@/prototype/engine";
import { photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { borderNotices, localOriginName, originCountry } from "@/prototype/origins";
import { DollarHint } from "./DollarHint";
import { stripSource } from "@/content/reason";
import {
  alertsOn,
  fetchForecast,
  weatherSummary,
  type DayForecast,
  type Forecast,
} from "@/prototype/forecast";
import type { RawSearchParams } from "@/prototype/params";
import {
  CATEGORIES,
  decodeTrip,
  hasSmallKids,
  travelerCount,
  withLang,
  type Category,
} from "@/prototype/trip";
import { hubName, textOf } from "@/prototype/text";
import type { DomainText } from "@/prototype/text";
import { useI18n } from "@/i18n/context";
import type { Lang } from "@/i18n/lang";
import type { UiText } from "@/i18n/ui/pt";
import { tripQuery } from "@/prototype/query";
import { rememberTune, tuneSignature } from "@/prototype/tune-memory";
import { answersRecap, byTunePriority, toggleOption, tunePriority, tuneQuiz, type QuizScreen } from "@/prototype/quiz";
import type { TripParams } from "@/prototype/params";
import { destinoOf } from "@/prototype/recommend";
import { asked, type Asked } from "@/prototype/asked";
import { tripBrief } from "@/prototype/brief";
import { Icon, type IconName } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import { joinSentences } from "./join-sentences";
import s from "../toolStyles";
import { FlipCard } from "./FlipCard";
import { isStroll } from "@/prototype/registry";
import { PendingContext, ReplaceContext } from "./replace";
import { RegisteredStays } from "./RegisteredStay";
import { normalizeSearch, originalFor } from "./original-trip";
import { GuidesContext, tripGuides } from "./guides";
import { DayNav, type DayNavItem } from "./DayNav";
import { AddPlace } from "./AddPlace";
import { SaveTrip } from "./SaveTrip";
import { MyBookings } from "./MyBookings";
import {
  carLinks,
  carPickupCity,
  esimLinks,
  insuranceLinks,
  roomsFor,
  stayLinks,
  tripLinks,
  withPartners,
  ticketLink,
  type BookingLink,
} from "@/prototype/booking";
import { placeTicket } from "@/prototype/tickets";
import { destinationData, extrasLoaded } from "@/prototype/registry";
import { loadExtrasClient } from "@/prototype/load-client";
import type { Destination, DestinationId } from "@/data/destinations";
import {
  buildCombo,
  comboCosts,
  comboMinDays,
  comboPair,
  noCarChosen,
  type ComboItinerary,
} from "@/prototype/combo";
import { DAY_COLORS, TripMap, type TripMapDay } from "./TripMap";
import { Actions, PDF_EVENT, viewLink } from "./Actions";
import { Logo } from "../_ui/Logo";
import { ConfirmDialog } from "../_ui/ConfirmDialog";
import { ENGAGED_EVENT, FeedbackBox, type FeedbackSignal } from "./FeedbackBox";
import {
  currentShortLink,
  loadQr,
  qrSvg,
  SHORT_LINK_EVENT,
  type ShortLink,
} from "./short-link";
import { nextInRing, swapRing } from "./swap-ring";
import { PersonalizeTip } from "./PersonalizeTip";
import { track, trackItinerary, reportPlace, timeToItinerary } from "../_ui/track";
import { journey } from "../_ui/journey";
import { useTicketTap } from "../_ui/ticket-tap";
import { readTracker } from "../_ui/day-read";
import { INSTAGRAM, SITE } from "@/app/site";

/** Same title pattern the public pages will use ("Roteiro de 4 dias em Florianópolis com crianças"). */
export function itineraryTitle(raw: RawSearchParams, t: UiText): string {
  const trip = decodeTrip(raw);
  const name =
    trip.com && trip.com !== trip.destino && trip.destino !== "auto"
      ? `${destinationOf(trip.destino).shortName} + ${destinationOf(trip.com).shortName}`
      : townOfVersion(destinoOf(trip), Array.isArray(raw.versao) ? raw.versao[0] : raw.versao);
  return t.meta.itineraryTitle(trip.dias, name, trip.criancas.length > 0);
}

/**
 * A link that changes the itinerary in place (swap, schedule mode, undo): new URL without a new
 * history entry and without asking the server. Modified clicks (new tab) keep the plain href.
 */
/** "2026-12-21" → "21/12/2026", for the owner seal (the date only, no clock: no time zone shift). */
export function ownerDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/** Matches a media query on the client (the itinerary only renders in the browser). */

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Set by a "Trocar" tap; read after the new itinerary renders to say what came in (screen readers and a visible line). */
let pendingSwap: { day: number; slot: string; from: string; drinks?: boolean } | null = null;
/** Set by "Deixar livre", "Mover para…" and "Adicionar": the line shown once the new itinerary renders. */
let pendingEdit: string | null = null;
/** Journey history (journey.ts): the last itinerary sent and the days already seen, module-level like pendingSwap. */
let lastJourneyDays = "";
const seenJourneyDays = new Set<string>();
/** Where the edit landed (an idea put in a day): the toast offers to go there. */
let pendingEditAnchor: string | null = null;
/** An edit from the menu or "Adicionar": the stops it changes fade out and in (ViewTransition "vt-edit"), the page stays. */
let pendingFade = false;
/** "Se chover" swapped: that day's rain row turns like a swapped stop (vt-swap, tech lead 28/12/2026: the old
 * flash read as two blinks, an error); module-level like pendingSwap, so it survives the swap's re-render. */
let pendingRainSwap: { day: number; until: number } | null = null;
export const noteEdit = (text: string, anchor: string | null = null) => {
  pendingEdit = text;
  pendingEditAnchor = anchor;
  pendingFade = true;
};

const ALL_DAYS_KEY = "planejai:dias-abertos";
/** Marks the history entry added while Personalizar is open. */
const TUNE_ENTRY = "roteiroTune";
const onTuneEntry = () => typeof window !== "undefined" && window.history.state?.[TUNE_ENTRY] === true;
/** A tap this close to the end of the opening turn is still the second half of a double tap. */
const SECOND_TAP_MS = 300;
/** The button answers again after this even if the end of the turn is never reported (animation cancelled). */
const TURN_LIMIT_MS = 2000;

type BookItem = {
  text: string;
  links: BookingLink[];
  /** What the buttons cannot say (two tickets, another starting city). */
  hint?: string;
  /** Insurance is never a booking item: optional, one line in "Antes de ir". */
  kind: Exclude<OfferKind, "seguro" | "passeio">;
  booked: boolean;
};
/** Booking status per trip on this device (never in the URL nor on the server). */
const BOOKED_KEY = "planejai:reservado:v1";
const readBooked = (key: string): string[] => {
  try {
    const all = JSON.parse(localStorage.getItem(BOOKED_KEY) ?? "{}") as Record<
      string,
      string[]
    >;
    return Array.isArray(all[key]) ? all[key] : [];
  } catch {
    return [];
  }
};
const writeBooked = (key: string, kinds: string[]) => {
  try {
    const all = JSON.parse(localStorage.getItem(BOOKED_KEY) ?? "{}") as Record<
      string,
      string[]
    >;
    if (kinds.length) all[key] = kinds;
    else delete all[key];
    localStorage.setItem(BOOKED_KEY, JSON.stringify(all));
  } catch {}
};

/**
 * "Reservar sua viagem" (interview, 07/12/2026; product, UX and revenue reviews): not a shop, a checklist. Each item
 * says "Falta reservar" or "Já tenho"; while it is missing, the same buttons as its block (at most 2, fixed order,
 * ★ only on a partner link). The "Reserve pelos links…" disclosure only when a partner is in the list.
 */
function BookChecklist({
  items,
  storageKey,
  anyPartner,
  replayKey,
}: {
  items: BookItem[];
  storageKey: string;
  anyPartner: boolean;
  /** Goes up each time Personalizar rebuilt the itinerary: one more wink once the new one is on screen. */
  replayKey: number;
}) {
  const { t } = useI18n();
  const B = t.itinerary.book;
  const [marked, setMarked] = useState<string[]>([]);
  useEffect(() => setMarked(readBooked(storageKey)), [storageKey]);
  const toggle = (kind: string) => {
    const next = marked.includes(kind)
      ? marked.filter((k) => k !== kind)
      : [...marked, kind];
    setMarked(next);
    writeBooked(storageKey, next);
  };
  const done = items.filter(
    (x) => x.booked || marked.includes(`${x.kind}:${x.text}`),
  ).length;
  // A wink with a shine (tech lead, 08/12/2026): when the itinerary loads (once it is on screen; on phones the card
  // is at the end), when the tour ends, after Personalizar rebuilds it and then every minute; only while something
  // is still left to book. The class is put back for each run.
  const card = useRef<HTMLElement>(null);
  const [shine, setShineRaw] = useState(false);
  const left = useRef(0);
  left.current = items.length - done;
  const setShine = useCallback((on: boolean) => {
    if (!on || left.current > 0) setShineRaw(on);
  }, []);
  useEffect(() => {
    if (!replayKey) return;
    const timer = window.setTimeout(() => setShine(true), 300);
    return () => window.clearTimeout(timer);
  }, [replayKey, setShine]);
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    let timer = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      io.disconnect();
      timer = window.setTimeout(() => setShine(true), 900);
    });
    io.observe(el);
    const again = () => window.setTimeout(() => setShine(true), 450);
    window.addEventListener(BOOK_SHINE_EVENT, again);
    // And once a minute, scrolling or idle (tech lead, 08/12/2026); not while the tab is in the background.
    const every = window.setInterval(() => {
      if (!document.hidden) setShine(true);
    }, 60_000);
    return () => {
      io.disconnect();
      window.clearTimeout(timer);
      window.clearInterval(every);
      window.removeEventListener(BOOK_SHINE_EVENT, again);
    };
  }, [setShine]);
  return (
    <section
      ref={card}
      onAnimationEnd={(e) => {
        // The shine (::after) ends last; the hop ends first.
        if (e.animationName.includes("book-shine")) setShine(false);
      }}
      className={`${s.card} ${s.bookCard} ${shine ? s.bookShine : ""} ${s.noPrint}`}
      aria-labelledby="reservar-titulo"
      data-tour="book"
    >
      <div className={s.between}>
        <h2 id="reservar-titulo" className={s.h3}>
          {B.title}
        </h2>
        <span className={`${s.small} ${s.muted}`}>
          {B.progress(done, items.length)}
        </span>
      </div>
      <ul className={s.bookList}>
        {items.map((item) => {
          const id = `${item.kind}:${item.text}`;
          const isDone = item.booked || marked.includes(id);
          return (
            <li key={id} className={isDone ? s.bookDone : undefined}>
              <div className={s.bookHead}>
                <Icon
                  name={isDone ? "check" : OFFER_ICON[item.kind]}
                  size={18}
                />
                <span>
                  {item.text}
                  {/* "Falta reservar" only for screen readers: the highlighted card already says it (07/12/2026). */}
                  {!isDone && (
                    <span className={s.srOnly}>{` (${B.missing})`}</span>
                  )}
                </span>
              </div>
              {item.hint && !isDone && <p className={`${s.tiny} ${s.muted} ${s.bookHint}`}>{item.hint}</p>}
              <div className={s.bookActions}>
                {!isDone &&
                  item.links
                    .slice(0, 2)
                    .map((l, i, shown) => (
                      <OfferLink
                        key={l.url}
                        link={l}
                        kind={item.kind}
                        className={l.route ? `${s.offerBtn} ${s.bookTicket}` : s.offerBtn}
                        text={l.route ? () => t.offers.ticket(i + 1, shown.length, l.route!) : undefined}
                        star
                        where="lista"
                      />
                    ))}
                {item.booked ? (
                  <span className={`${s.small} ${s.muted}`}>
                    {B.fromBooking}
                  </span>
                ) : (
                  <button
                    type="button"
                    className={`${s.chip} ${s.bookStatus}`}
                    aria-pressed={isDone}
                    onClick={() => toggle(id)}
                  >
                    {/* A checkbox look (tech lead, 08/12/2026): empty while missing, ticked once they have it. */}
                    <Icon name={isDone ? "squareCheck" : "square"} size={16} />
                    {isDone ? B.have : B.markHave}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {/* The partner disclosure (CDC/CONAR): short, at the foot of the card, tied to the ★ (tech lead, 08/12/2026). */}
      {anyPartner && (
        <p className={`${s.tiny} ${s.muted} ${s.bookPartnerNote}`}>
          {t.offers.partnerShort}
        </p>
      )}
    </section>
  );
}
/** "dia-3" or "parada-3-lunch" → 3. */
const dayOfAnchor = (anchor: string): number | null => {
  const m = /^(?:dia|parada)-(\d+)/.exec(anchor);
  return m ? Number(m[1]) : null;
};

/** Icons of the trip tags (same as the suggestion cards). */
const ARRIVAL_ICON: Record<string, IconName> = { flight: "plane", bus: "bus", own_car: "car", local: "mapPin" };
const LOCAL_ICON: Record<string, IconName> = { own_car: "car", rental_car: "car", ride_hailing: "navigation", public_transit: "bus", walk_bike: "route" };

/**
 * A tap on it is heard by the browser, not by React's onClick (27/12/2026): while a View Transition is being captured
 * React drops events, and the lost tap followed the link and reloaded the whole page (half a second on a slow phone).
 */
function StateLink({
  href,
  showBusy = true,
  onTap,
  ...rest
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "onClick" | "onClickCapture"> & {
  href: string;
  /** Runs before the change; not on a tap that opens a new tab. */
  onTap?: () => void;
  /**
   * Spinner on the tapped link until the new itinerary is on screen (tech lead, 08/12/2026: everything that takes
   * a moment). Tied to the transition's pending flag, so it ends exactly when the rebuild commits.
   */
  showBusy?: boolean;
}) {
  const replace = useContext(ReplaceContext);
  const pending = useContext(PendingContext);
  const [clicked, setClicked] = useState(false);
  useEffect(() => {
    if (!pending) setClicked(false);
  }, [pending]);
  const busy = showBusy && clicked && pending;
  const link = useRef<HTMLAnchorElement>(null);
  const tap = useEffectEvent((e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    if (busy) return;
    onTap?.();
    // Urgent update first: the spinner paints before the engine recomputes inside the transition.
    setClicked(true);
    replace(href);
  });
  useEffect(() => {
    const el = link.current;
    const listen = (e: MouseEvent) => tap(e);
    el?.addEventListener("click", listen);
    return () => el?.removeEventListener("click", listen);
  }, []);
  return (
    <a
      ref={link}
      href={href}
      {...rest}
      className={busy ? `${rest.className ?? ""} ${s.linkBusy}` : rest.className}
      aria-busy={busy || undefined}
    />
  );
}

/**
 * "Desfazer alterações" with a question first (07/12/2026, interview): one tap used to drop every swap and
 * adjustment. Still a real link (open in a new tab keeps working); a plain click opens the one ConfirmDialog of
 * the page (kept outside the toast, which leaves after a few seconds).
 */
/** The stop that just changed glows for a moment after its flap turns (see .justSwapped). */
function glow(el: HTMLElement | null) {
  if (!el) return;
  el.classList.remove(s.justSwapped!);
  void el.offsetWidth; // a second swap of the same stop glows again
  el.classList.add(s.justSwapped!);
  setTimeout(() => el.classList.remove(s.justSwapped!), 1600);
}

type NoteOffer = { label: string; href: string };
type SwapNoteHandle = { show: (text: string, anchor?: string | null, offer?: NoteOffer | null) => void; hide: () => void };

/** The edit note, a toast: it leaves after a few seconds ("Desfazer alterações" stays in the toolbar). */
function SwapNote({
  ref,
  undoHref,
  onSee,
  onAskUndo,
}: {
  ref: Ref<SwapNoteHandle>;
  undoHref: string;
  /** Goes to the stop the edit landed on. */
  onSee: (anchor: string) => void;
  onAskUndo: () => void;
}) {
  const I = useI18n().t.itinerary;
  const [note, setNote] = useState<{ text: string; anchor: string | null; offer: NoteOffer | null } | null>(null);
  const replaceUrl = useContext(ReplaceContext);
  /** The time stops while the finger, the mouse or the focus is on the note. */
  const [held, setHeld] = useState(false);
  useImperativeHandle(ref, () => ({
    show: (text, anchor = null, offer = null) => {
      setHeld(false);
      setNote({ text, anchor, offer });
    },
    hide: () => setNote(null),
  }), []);
  useEffect(() => {
    if (!note || held) return;
    const timer = setTimeout(() => setNote(null), note.offer ? 12_000 : 8000);
    return () => clearTimeout(timer);
  }, [note, held]);
  return (
    // Always in the DOM, so screen readers announce each swap.
    <div className={s.swapNote} role="status" aria-live="polite">
      {/* key: each new note slides in again, so an edit far from the corner is still noticed. */}
      {note && (
        <div
          key={note.text}
          className={s.swapToast}
          onPointerEnter={() => setHeld(true)}
          onPointerLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          <span>{note.text}</span>
          {note.anchor && (
            <button
              type="button"
              className={s.linkBtn}
              onClick={() => onSee(note.anchor!)}
            >
              {I.seeIt}
            </button>
          )}
          {note.offer && (
            <button
              type="button"
              className={s.linkBtn}
              onClick={() => {
                pendingEdit = I.noDrinksDone;
                pendingEditAnchor = null;
                replaceUrl(note.offer!.href);
              }}
            >
              {note.offer.label}
            </button>
          )}
          <UndoLink className={s.linkBtn} href={undoHref} onAsk={onAskUndo} />
        </div>
      )}
    </div>
  );
}

type UndoDialogHandle = { ask: () => void };

/** "Desfazer alterações?": stays open, with a spinner on "Desfazer", until the rebuilt itinerary is on screen. */
function UndoDialog({ ref, onConfirm }: { ref: Ref<UndoDialogHandle>; onConfirm: () => void }) {
  const I = useI18n().t.itinerary;
  const pending = useContext(PendingContext);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useImperativeHandle(ref, () => ({ ask: () => setOpen(true) }), []);
  useEffect(() => {
    if (busy && !pending) {
      setBusy(false);
      setOpen(false);
    }
  }, [busy, pending]);
  return (
    <ConfirmDialog
      open={open}
      title={I.undoTitle}
      body={I.undoBody}
      confirmLabel={I.undoYes}
      cancelLabel={I.undoNo}
      busy={busy}
      onCancel={() => setOpen(false)}
      onConfirm={() => {
        setBusy(true);
        onConfirm();
      }}
    />
  );
}

function UndoLink({
  href,
  className,
  onAsk,
  short = false,
}: {
  href: string;
  className?: string;
  onAsk: () => void;
  /** "Desfazer" on the toolbar (fits beside Personalizar and Ajuda on a phone); the full name stays for readers. */
  short?: boolean;
}) {
  const { t } = useI18n();
  // Heard by the browser, like StateLink: a tap React drops would undo everything without asking.
  const link = useRef<HTMLAnchorElement>(null);
  const tap = useEffectEvent((e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)
      return;
    e.preventDefault();
    onAsk();
  });
  useEffect(() => {
    const el = link.current;
    const listen = (e: MouseEvent) => tap(e);
    el?.addEventListener("click", listen);
    return () => el?.removeEventListener("click", listen);
  }, []);
  return (
    <a
      ref={link}
      href={href}
      className={className}
      aria-haspopup="dialog"
      aria-label={short ? t.itinerary.undo : undefined}
      title={short ? t.itinerary.undo : undefined}
    >
      {short ? t.itinerary.undoShort : t.itinerary.undo}
    </a>
  );
}

/** External links open in a new tab so the itinerary stays where the reader left it. */
const EXT = { target: "_blank", rel: "noopener noreferrer" } as const;
const EXT_NOFOLLOW = {
  target: "_blank",
  rel: "noopener noreferrer nofollow",
} as const;

const minutesLabel = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
};
const minutesOfDay = (hhmm: string) =>
  Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Idle time between two stops, travel excluded. */
const freeMinutes = (prev: Stop, next: Stop) =>
  minutesOfDay(next.start) -
  minutesOfDay(prev.end) -
  (next.travel?.minutes ?? 0);

const forecastLine = (f: DayForecast, t: UiText, lang: Lang) =>
  t.itinerary.forecast(
    weatherSummary(f.code, lang),
    f.temp_min_c,
    f.temp_max_c,
    f.rain_chance !== null ? Math.round(f.rain_chance * 100) : null,
    f.precipitation_mm,
  );
/** A rainy day for the icon: rain or storm in the symbol, or 5 mm or more. */
const rainyDay = (f: DayForecast | undefined) =>
  Boolean(f && ((f.code !== null && f.code >= 51) || f.precipitation_mm >= 5));

/** "22 de janeiro" / "22 de enero". */
const dateLabel = (date: string, t: UiText, T: DomainText) => {
  const [, m, d] = date.split("-").map(Number) as [number, number, number];
  return t.common.date(d, T.months[m - 1]!);
};
/** "22 a 25 de janeiro", or "30 de janeiro a 2 de fevereiro" across months. */
const rangeOfDates = (from: string, to: string, t: UiText, T: DomainText) =>
  t.common.dateRange(
    from.slice(5, 7) === to.slice(5, 7)
      ? String(Number(from.slice(8, 10)))
      : dateLabel(from, t, T),
    dateLabel(to, t, T),
  );
/** "22 jan": for one-line summaries. */
const shortDate = (date: string, T: DomainText) => {
  const [, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${d} ${T.months[m - 1]!.slice(0, 3)}`;
};

const LEG_ICON: Record<ArrivalLeg["kind"], IconName> = {
  flight: "plane",
  bus: "bus",
  car: "car",
  landing: "hourglass",
  wait: "clock",
  transfer: "navigation",
};
const legIcon = (leg: ArrivalLeg): IconName => LEG_ICON[leg.kind];

function Price({ tag }: { tag: PriceTag }) {
  const { T } = useI18n();
  if (tag.kind === "free")
    return (
      <span className={s.priceTag} data-kind="free">
        <Icon name="circleCheck" size={14} />
        <span>{tag.label}</span>
      </span>
    );
  if (tag.kind === "check")
    return (
      <span className={s.priceTag} data-kind="check">
        <Icon name="info" size={14} />
        <span>{tag.label}</span>
      </span>
    );
  return (
    <span className={s.priceTag} data-kind="range">
      <Icon name="wallet" size={14} />
      <span>
        {tag.min === 0
          ? T.price.upTo(fmt(tag.max))
          : rangeLabel([tag.min, tag.max])}{" "}
        {tag.unit}
      </span>
    </span>
  );
}

/** Everything the engine works out for an address: the versions, the itinerary on screen and its estimate. */
function computeItinerary(raw: RawSearchParams, lang: Lang) {
  const one = (k: string) => (Array.isArray(raw[k]) ? raw[k][0] : raw[k]);
  const trip = withLang(decodeTrip(raw), lang);
  const versions = buildVersions(trip);
  const version = versions.find((v) => v.id === one("versao")) ?? versions[0]!;
  const edits = {
    skip: new Set((one("pular") ?? "").split(",").filter(Boolean)),
    pins: parsePins(one("fixo")),
  };
  // A combined trip (combo.ts, stage A): two single-city itineraries joined by a moving day.
  const combo = buildCombo(trip, version, edits);
  const itinerary = combo ?? buildItinerary(trip, version, edits);
  // The estimate follows the stops on screen (swaps, "Deixar livre", "Adicionar"), not just the version.
  const costs = combo
    ? comboCosts(trip, combo)
    : itineraryCosts(trip, itinerary);
  return { trip, versions, version, combo, itinerary, costs };
}

/**
 * The whole itinerary, computed in the browser (the destination data is already loaded). Memoized, and the engine runs
 * once per address (13/12/2026): "Trocar" ran it again for the pending state and for every note, menu or tour step,
 * 0.3 to 0.7 s on a slow phone.
 */
export const ItineraryView = memo(function ItineraryView({ raw }: { raw: RawSearchParams }) {
  const one = (k: string) => (Array.isArray(raw[k]) ? raw[k][0] : raw[k]);
  const { lang, t, T, locale, path } = useI18n();
  const I = t.itinerary;
  const ROTEIRO = path("/roteiro");
  // Search-only places (Overture) arrive when the traveler opens a search: the engine runs again with them.
  const [extrasTick, setExtrasTick] = useState(0);
  const { trip, versions, version, combo, itinerary, costs } = useMemo(
    () => computeItinerary(raw, lang),
    [raw, lang, extrasTick], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const destino = destinoOf(trip);
  const destination = destinationOf(destino);
  /** The city's guide (hub, or its only guide), opened in a new tab so the trip stays on screen. */
  const guides = useContext(GuidesContext);
  const cityGuide = guides[destino]?.city;
  /** Municipality of the lodging: São Joaquim in "Vinhos e frio", the destination everywhere else. */
  const town = townOf(destino, version.region);
  // Funnel: one "roteiro" per trip and version in this tab (swaps and edits don't count again).
  // The first one also says how long it took from the form (a bucket, nothing about the person).
  // Since 18/12/2026 it also carries the tab's itinerary id, a whitelisted summary and the place ids (admin metrics:
  // itineraries, PDFs and the places ranking; never gest, ages, cuisine or diet).
  useEffect(
    () =>
      trackItinerary(
        {
          destino,
          dias: trip.dias,
          versao: Math.max(1, versions.findIndex((v) => v.id === version.id) + 1),
          mes: trip.mes,
          adultos: trip.adultos + trip.idosos,
          criancas: trip.criancas.length,
          categoria: trip.categoria,
          ocasiao: trip.ocasiao,
          orcamento: trip.orcamento,
          origem: trip.de,
          places: [...new Set(itinerary.days.flatMap((d) => d.stops.map((st) => st.place.id)))],
        },
        timeToItinerary() ?? undefined,
      ),
    // Once per trip and version: swaps and edits are not new itineraries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [destino, trip.dias, version.id],
  );
  const skipped = (one("pular") ?? "").split(",").filter(Boolean);
  const pinsRaw = one("fixo");
  // Always with times (tech lead, 07/12/2026): "Por período" left the screen; old links with horarios=periodos
  // open with times too.
  const detailed = true;
  const legs = combo?.combo.legs ?? null;
  /** City of a place (a combined trip has two): the first leg's when it knows the place, else the second's. */
  const destOf = (placeId: string): DestinationId =>
    legs
      ? placeById(legs[0]!.destino, placeId)
        ? legs[0]!.destino
        : legs[1]!.destino
      : destino;
  /** City of a day; the moving day belongs to the second city from the afternoon. */
  const dayDest = (index: number): DestinationId =>
    legs && combo
      ? index < combo.combo.movingDay
        ? legs[0]!.destino
        : legs[1]!.destino
      : destino;
  // A lighter day was shown (the base for the "Prefiro o ritmo normal" rate), once per trip in this tab.
  const hasLight = itinerary.days.some((d) => d.light);
  useEffect(() => {
    if (hasLight) track("dia-leve", destino, `${destino}:${trip.dias}`);
  }, [hasLight, destino, trip.dias]);
  const forecast = useForecast(
    destino,
    itinerary.baseGeo,
    itinerary.days.map((d) => d.date),
  );
  /** Official INMET warnings that touch any day of the trip. */
  const tripAlerts = (forecast?.alerts ?? []).filter((a) =>
    itinerary.days.some((d) => alertsOn([a], d.date).length > 0),
  );
  const people = travelerCount(trip);
  /** Day trips from home, with no stay informed: there is no lodging to sell nor to charge. */
  const sleepsHome = version.arrival.mode === "local" && !itinerary.ownLodging;
  const own = (text: string) => (sleepsHome ? textOf(lang).fromStart(text) : text);
  /** Saved in "Minhas viagens": kept by every link of this screen, so edits update the saved copy. */
  const salva = one("salva") ?? undefined;
  /** A link someone shared "só para ver": no edit controls; "Editar uma cópia" drops the flag. */
  const viewOnly = one("ver") === "1";
  // "Esse roteiro ajudou?" is always at the end of the itinerary (tech lead, 06/12/2026, overruling the
  // product-critic's "only after a sign of use"). The sign (PDF, share, last day on screen for 3 s) is still
  // recorded with the rating, so ratings given before any use can be told apart.
  const [engaged, setEngaged] = useState<FeedbackSignal | null>(null);
  const lastDayNumber = itinerary.days.length;
  useEffect(() => {
    if (viewOnly || engaged) return;
    const onEngaged = (e: Event) =>
      setEngaged((e as CustomEvent<FeedbackSignal>).detail);
    const onPrint = () => setEngaged("pdf");
    window.addEventListener(ENGAGED_EVENT, onEngaged);
    window.addEventListener("beforeprint", onPrint);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const el = document.getElementById(`dia-${lastDayNumber}`);
    const observer = el
      ? new IntersectionObserver(
          ([entry]) => {
            clearTimeout(timer);
            if (entry?.isIntersecting)
              timer = setTimeout(() => setEngaged("scroll"), 3000);
          },
          { threshold: 0.3 },
        )
      : null;
    if (el) observer?.observe(el);
    return () => {
      window.removeEventListener(ENGAGED_EVENT, onEngaged);
      window.removeEventListener("beforeprint", onPrint);
      observer?.disconnect();
      clearTimeout(timer);
    };
  }, [viewOnly, engaged, lastDayNumber]);
  /** "Ideias": places kept aside for later (not in any day), in the URL like the rest of the state. */
  const ideias = (one("ideias") ?? "")
    .split(",")
    .filter((id) => /^[a-z0-9-]+$/.test(id));
  const ideiasParam = (list: string[]) =>
    [...new Set(list)].join(",") || undefined;
  const base = {
    versao: version.id,
    horarios: detailed ? undefined : "periodos",
    salva,
    ideias: ideiasParam(ideias),
  };
  /**
   * "Trocar" pins every other stop, so only the chosen one changes, and moves to the next option of
   * the stop's fixed list (it wraps around, so the traveler can always get back to a previous one).
   * No hash: the page must stay where it is, without jumping.
   */
  /** Swapping, freeing or keeping aside a requested place also drops it from "Não quero perder". */
  const tripWithout = (drop?: string) =>
    drop ? { ...trip, quero: trip.quero.filter((id) => id !== drop) } : trip;
  const swapHref = (
    day: number,
    target: Parameters<typeof swapPins>[2],
    replacement: string,
    drop?: string,
  ) =>
    `${ROTEIRO}?${tripQuery(tripWithout(drop), { ...base, pular: skipped.join(",") || undefined, fixo: encodePins(swapPins(itinerary, day, target, replacement)) })}`;
  /** Places already in the itinerary: "Trocar" skips them (the engine never repeats a place). */
  const placedIds = new Set(itinerary.days.flatMap((d) => d.stops.map((st) => st.place.id)));
  const swapped = Boolean(pinsRaw) || skipped.length > 0;
  /** The trip without its edits: the swap lists stay the same while the traveler swaps (swap-ring.ts). */
  const ringKey = tripQuery(trip, { versao: version.id });
  // "Desfazer alterações": any difference from the itinerary as first recommended (preferences included).
  const currentSearch = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) =>
      Array.isArray(v) ? v.map((x) => [k, x]) : v === undefined ? [] : [[k, v]],
    ),
  ).toString();
  const [original, setOriginal] = useState<string | null>(null);
  useEffect(() => setOriginal(originalFor(currentSearch)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const changed =
    swapped ||
    (original !== null && normalizeSearch(currentSearch) !== original);
  const undoHref =
    original !== null
      ? `${ROTEIRO}?${original}${salva ? `&salva=${encodeURIComponent(salva)}` : ""}`
      : `${ROTEIRO}?${tripQuery(trip, base)}`;
  /** Any edit ("Deixar livre", "Mover para…", "＋ Adicionar") is a new `fixo`: same mechanism as "Trocar". */
  const editHref = (pins: Pins, ideas: string[] = ideias, drop?: string) =>
    `${ROTEIRO}?${tripQuery(tripWithout(drop), { ...base, ideias: ideiasParam(ideas), pular: skipped.join(",") || undefined, fixo: encodePins(pins) })}`;
  /** "Sem cervejaria e vinícola": the trip keeps its edits; only the stops about drinks are picked again. */
  const noDrinksHref = () => {
    const pins = pinsOf(itinerary).map((d) => ({
      ...d,
      stops: d.stops.map((id) => {
        const place = id ? placeById(destOf(id), id) : null;
        return place && !trip.quero.includes(place.id) && /^(brewery|winery)/.test(place.tags["roteirosc:experience"] ?? "") ? null : id;
      }),
    }));
    return `${ROTEIRO}?${tripQuery({ ...trip, evitar: [...trip.evitar, "alcohol"], inclui: trip.inclui.filter((k) => k !== "brewery" && k !== "winery") }, { ...base, ideias: ideiasParam(ideias), pular: skipped.join(",") || undefined, fixo: encodePins(pins) })}`;
  };
  const needExtras = () => {
    if (!extrasLoaded(destino))
      loadExtrasClient(destino).then(
        () => setExtrasTick((n) => n + 1),
        () => {},
      );
  };
  const catalog = legs
    ? [
        ...catalogOf(legs[0]!.destino),
        ...catalogOf(legs[1]!.destino).filter(
          (e) => !placeById(legs[0]!.destino, e.id),
        ),
      ]
    : catalogOf(destino);
  // Requests that did not fit show in Ideias too, marked, ready to go into a day.
  // A marriage proposal is a surprise: only the stop itself says it, never the top of the screen.
  const edited = Boolean(one("fixo") || one("pular"));
  const asks = asked(trip, itinerary, { edited }).filter((a) => a.key !== "proposal");
  const unplacedIds = itinerary.unplaced.map((u) => u.id);
  const ideaPlaces = [...new Set([...ideias, ...unplacedIds])]
    .map((id) => catalog.find((c) => c.id === id))
    .filter((c) => c !== undefined);
  const replaceUrl = useContext(ReplaceContext);
  // The note and the undo dialog keep their own state, and the glow is a class on the element: none of them redraws
  // the whole itinerary, which costs ~0.2 s on a slow phone (13/12/2026). For the same reason this component must not
  // read PendingContext.
  const note = useRef<SwapNoteHandle>(null);
  const undoDialog = useRef<UndoDialogHandle>(null);
  const askUndo = () => undoDialog.current?.ask();
  // Journey history: the itinerary on screen as place names, once per change (the first and last one a person saw),
  // and each day that came into view, once per day of this trip.
  const daysLine = itinerary.days.map((d) => `Dia ${d.number}: ${d.stops.map((st) => `${st.slot} ${st.place.name}`).join(" · ")}`).join("\n");
  useEffect(() => {
    if (daysLine === lastJourneyDays) return;
    lastJourneyDays = daysLine;
    journey("roteiro", { d: `${destino} · ${trip.dias} dias · versão ${version.id} · saindo de ${origin.name}`, s: daysLine.slice(0, 3000) });
  }, [daysLine]); // eslint-disable-line react-hooks/exhaustive-deps
  // Layout effect: the note comes in with the new itinerary; a passive one waits for the view transition to start.
  useLayoutEffect(() => {
    pendingFade = false;
    if (pendingEdit) {
      journey("edicao", { d: pendingEdit });
      note.current?.show(pendingEdit, pendingEditAnchor);
      pendingEdit = null;
      pendingEditAnchor = null;
    }
    const p = pendingSwap;
    if (!p) return;
    const day = itinerary.days[p.day];
    const now = day?.stops.find((x) => x.slot === p.slot)?.place.name;
    if (now === p.from) return; // the new itinerary has not rendered yet
    pendingSwap = null;
    if (now) {
      journey("troca", { d: `Dia ${day!.number} · ${p.slot}: ${p.from} → ${now}` });
      // Out of a brewery or a winery: one tap says it is not for them, instead of swapping each one (tech lead, 13/12/2026).
      const offer = p.drinks && !trip.evitar.includes("alcohol") ? { label: I.noDrinks, href: noDrinksHref() } : null;
      note.current?.show(I.swapped(p.from, now), null, offer);
      glow(document.getElementById(`parada-${day!.number}-${p.slot}`));
    }
  });
  /** "Personalizar" turns the days over like a flash card: preferences on the back. */
  // Reloaded (or mounted again) with Personalizar open: it comes back open, never to the days by itself (02/01/2027).
  const [tuneOpen, setTuneOpen] = useState(() => !viewOnly && onTuneEntry());
  /**
   * Personalizar edits a draft (tech lead, 08/12/2026: rebuilding on every tap froze the screen). Chips and the
   * budget write the would-be /roteiro href here; the engine runs once, when the card turns back to the days
   * ("Ver roteiro" at the foot or the toolbar button). Any real change of the trip (Desfazer…) drops the draft.
   */
  const [tuneDraft, setTuneDraft] = useState<string | null>(null);
  const applyOnTurn = useRef<string | null>(null);
  /** A budget typed a moment ago, not in the draft yet. */
  const budgetFlush = useRef<(() => string | null) | null>(null);
  const tripKey = tripQuery(trip);
  /** Counts the rebuilds made by Personalizar, bumped when the new itinerary commits (the booking card winks). */
  const [tuneRebuilt, setTuneRebuilt] = useState(0);
  const tuneApplying = useRef(false);
  /**
   * Everything below the days (ideas, Resumo, Orçamento, checklist, rating) leaves while Personalizar is open and
   * only comes back with the days on screen, already rebuilt (tech lead, 13/12/2026): it is about the old trip.
   */
  const [daysReady, setDaysReady] = useState(!tuneOpen);
  useEffect(() => {
    if (tuneApplying.current) setDaysReady(true);
  }, [itinerary]);
  useEffect(() => {
    setTuneDraft(null);
    if (tuneApplying.current) {
      tuneApplying.current = false;
      setTuneRebuilt((n) => n + 1);
    }
  }, [tripKey]);
  // What Personalizar changed (or "Desfazer" undid) stays for the next itinerary; a link only opened keeps nothing.
  const tuneKept = useRef(tuneSignature(trip));
  useEffect(() => {
    const now = tuneSignature(trip);
    if (viewOnly || now === tuneKept.current) return;
    tuneKept.current = now;
    rememberTune(trip);
  }, [tripKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const draftTrip = tuneDraft
    ? withLang(decodeTrip(new URL(tuneDraft, "http://x").searchParams), trip.lang)
    : trip;
  /**
   * The browser's Back with Personalizar open means "Ver roteiro" (tech lead, 13/12/2026: it left for the previous page
   * and lost what was marked). Opening adds a history entry with the same address; every way of closing goes back over
   * it, so Back and the buttons end in the same place and the next Back leaves the itinerary as usual.
   */
  const tuneEntry = useRef<"none" | "open" | "leaving">(tuneOpen ? "open" : "none");
  /** When the opening turn ended (until then, its time limit): a second tap made before that must not close the card. */
  const tuneTurnedAt = useRef(0);
  const openTune = () => {
    if (tuneEntry.current === "none") {
      // Going back over the entry does not jump: the page restores no scroll (RoteiroClient).
      // Next's own state goes along: without it, Next treats the same address as a navigation, and a tab opened before a
      // deploy can reload the whole page, closing the card that had just turned (02/01/2027).
      window.history.pushState({ ...window.history.state, [TUNE_ENTRY]: true }, "", window.location.href);
      tuneEntry.current = "open";
      tuneTurnedAt.current = performance.now() + TURN_LIMIT_MS;
    }
    applyOnTurn.current = null; // reopened before the turn back ended: the draft goes on from here
    setView("list"); // phones: Personalizar turns the days over, so they must be on screen
    setDaysReady(false);
    setTuneOpen(true);
    track("personalizar", destino, tripKey); // the metrics: did this person ever open it (the server keeps the first)
  };
  const turnToDays = () => {
    tuneEntry.current = "none";
    tuneTurnedAt.current = 0;
    applyOnTurn.current = budgetFlush.current?.() ?? tuneDraft;
    // Kept at the tap too: on a slow phone the person may leave before the new itinerary renders (29/12/2026).
    if (applyOnTurn.current && !viewOnly) {
      const next = decodeTrip(new URL(applyOnTurn.current, "http://x").searchParams);
      if (tuneSignature(next) !== tuneSignature(trip)) rememberTune(next);
    }
    setTuneOpen(false);
  };
  const closeTune = () => {
    if (tuneEntry.current === "none") return turnToDays();
    if (tuneEntry.current === "leaving") return; // a double tap must not go back twice
    tuneEntry.current = "leaving";
    window.history.back();
  };
  /** The toolbar button. A phone slow to answer gets a second tap, which used to turn the card right back (02/01/2027). */
  const toggleTune = (tappedAt: number) => {
    if (!tuneOpen) openTune();
    else if (tappedAt > tuneTurnedAt.current + SECOND_TAP_MS) closeTune();
  };
  const onBack = useEffectEvent((e: PopStateEvent) => {
    const state = e.state as Record<string, unknown> | null;
    if (tuneEntry.current !== "none") {
      // Still on the entry of Personalizar, or on a #section of it (no state): nobody went back.
      if (tuneEntry.current === "open" && (!state || state[TUNE_ENTRY])) return;
      turnToDays();
    }
    // Forward into an entry left behind: its address is the trip before the changes, so step back to the current one.
    else if (state?.[TUNE_ENTRY]) window.history.back();
  });
  useEffect(() => {
    const listen = (e: PopStateEvent) => onBack(e);
    window.addEventListener("popstate", listen);
    return () => window.removeEventListener("popstate", listen);
  }, []);
  const [tourOpen, setTourOpen] = useFirstTour(!viewOnly, () => tuneEntry.current !== "none");
  /** Opened from "Ajuda": the whole tour, not the first visit's three steps. */
  const [tourFull, setTourFull] = useState(false);
  /** "Alterar orçamento" (Orçamento block) opens the back on the budget field instead of the title. */
  const tuneFocus = useRef<"title" | "budget" | "travel" | "taste">("title");
  const onTuneTurned = useCallback((face: "front" | "back") => {
    // Focus follows the turn: the back's title (or the budget field), or the toggle when coming back.
    const id =
      face === "front"
        ? "personalizar-botao"
        : tuneFocus.current === "budget"
          ? "personalizar-orcamento"
          : tuneFocus.current === "travel"
            ? "tune-h-travel"
            : tuneFocus.current === "taste"
              ? "tune-h-taste"
              : "personalizar-titulo";
    const taste = face === "back" && tuneFocus.current === "taste";
    tuneFocus.current = "title";
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    // "Suas respostas · Ajustar": straight to those questions, past the budget.
    if (taste) target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    // Back on the days: now rebuild with what was marked (after the turn, so the animation stays smooth).
    // Closed before the opening turn ended: "back" settles first, and what was marked waits for the front.
    if (face === "back") {
      if (tuneEntry.current === "open") tuneTurnedAt.current = performance.now();
      return;
    }
    const href = applyOnTurn.current;
    applyOnTurn.current = null;
    if (href && href !== location.pathname + location.search) {
      tuneApplying.current = true;
      replaceUrl(href);
    } else setDaysReady(true);
  }, [replaceUrl]);
  /** Opens Personalizar from further down the page: the card turns where it is, so the page goes up to it. */
  const tuneFromTop = () => {
    openTune();
    // After the render: on the map view the button is hidden until openTune brings the list back.
    requestAnimationFrame(() =>
      document
        .getElementById("personalizar-botao")
        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };
  const answersLine = (
    <AnswersLine
      words={answersRecap(trip, version.local, lang)}
      onEdit={() => {
        tuneFocus.current = "taste";
        tuneFromTop();
      }}
    />
  );
  /** "Mudar horário de ida e volta" (Chegada and the way home): the back of the card, on its "Ida e volta" block. */
  const editTravel = () => {
    tuneFocus.current = "travel";
    tuneFromTop();
  };
  const editBudget = () => {
    tuneFocus.current = "budget";
    tuneFromTop();
  };
  useEffect(() => {
    if (!swapped) note.current?.hide();
  }, [swapped]);
  /** The whole state of the trip (what "Minhas viagens" stores), without the saved-trip id. */
  const stateQuery = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) =>
      k === "salva" || v === undefined
        ? []
        : [[k, Array.isArray(v) ? v[0]! : v] as [string, string]],
    ),
  ).toString();
  const maxLine = Math.max(...costs.lines.map((l) => l.value), 1);
  const { climate } = itinerary;
  const first = itinerary.days[0];
  const last = itinerary.days[itinerary.days.length - 1];
  const arrivalTag = arrivalPrice(trip, version);
  const doorToDoor = itinerary.arrivalLegs.reduce(
    (sum, l) => sum + l.minutes,
    0,
  );

  const adults = trip.adultos + trip.idosos;
  const totalRange = exampleRange(costs.total);
  const perPersonRange = exampleRange(costs.perPerson);
  // "Reservar": filled-in searches; only partner links plus Booking, Airbnb and Rentcars (withPartners, 28/12/2026).
  const origin = originOf(trip);
  const stayQuery = (place: string) =>
    first && last
      ? {
          place,
          city: town,
          uf: "SC",
          checkin: first.date,
          checkout: last.date,
          adults,
          kidAges: trip.criancas,
          pets: trip.pet,
          rooms: roomsFor(trip.adultos + trip.idosos),
          hostelworldCity: (destination as Destination).hostelworldCity ?? null,
          budgetTravel:
            version.category === "mochileiro" ||
            version.category === "economico",
        }
      : null;
  const baseStay = stayQuery(version.baseName === town ? town : `${version.baseName}, ${town}`);
  /** Combined trip: one lodging per city, searched with that city's own nights. */
  const legStays = (legs ?? []).map((leg) => {
    const days = leg.itinerary.days;
    const city = destinationOf(leg.destino);
    const q = baseStay
      ? {
          ...baseStay,
          place: `${leg.version.baseName}, ${city.name}`,
          city: city.name,
          checkin: days[0]!.date,
          checkout: days[days.length - 1]!.date,
          hostelworldCity: (city as Destination).hostelworldCity ?? null,
        }
      : null;
    return { leg, offers: q ? withPartners(stayLinks(q)) : [] };
  });
  const stayOffers: BookingLink[] = baseStay
    ? withPartners(stayLinks(baseStay))
    : [];
  /** "Reservar no Booking" for one mapped lodging: the Booking search by its name, with dates and group. */
  const lodgingOffer = (name: string): BookingLink | null => {
    const q = stayQuery(`${name}, ${town}`);
    return q ? (withPartners(stayLinks(q).slice(0, 1))[0] ?? null) : null;
  };
  const busPlan = origin.buses?.[destino];
  /** What the bus buttons cannot say: two tickets, another starting city, or a last stretch not sold online. */
  const busHint =
    version.arrival.mode !== "bus" || !/^[A-Z]{2}$/.test(origin.region)
      ? null
      : busPlan
        ? I.busHint(busPlan, localOriginName(origin.name, lang), destination.name)
        : I.busNotOnline(localOriginName(origin.name, lang));
  // Ticket already booked ("Já tenho reserva": arrival/departure times known): no ticket search.
  const arrivalOffers: BookingLink[] =
    !first || !last || trip.chega || trip.parte
      ? []
      : withPartners(
          version.arrival.mode === "flight" &&
            version.arrival.flight &&
            destination.hubs.airport.iata
            ? tripLinks({
                mode: "flight",
                from: version.arrival.flight.from.iata,
                to: destination.hubs.airport.iata,
                depart: first.date,
                back: last.date,
                adults,
                kidAges: trip.criancas,
                lang,
              })
            : version.arrival.mode === "bus" && /^[A-Z]{2}$/.test(origin.region)
              ? tripLinks({
                  mode: "bus",
                  fromCity: localOriginName(origin.name, lang),
                  fromUf: origin.region,
                  toCity: destination.name,
                  toUf: "SC",
                  depart: first.date,
                  back: last.date,
                  plan: busPlan,
                })
              : [],
        );
  // Rented car in the plan: pick it up at the arrival airport (also useful with the ticket already booked).
  const carOffers: BookingLink[] =
    version.local === "rental_car"
      ? withPartners(carLinks(destination.hubs.airport.iata))
      : [];
  // From abroad: an eSIM to land with mobile data (the origin decides, not the page language).
  const esimOffers: BookingLink[] = origin.id.startsWith("ext-")
    ? withPartners(esimLinks())
    : [];
  // From Brazil: travel insurance as one optional line in "Antes de ir" (Melhor Seguro, 12/12/2026). Screen only.
  const insuranceOffers: BookingLink[] =
    !origin.id.startsWith("ext-") && !sleepsHome && first && last
      ? withPartners(
          insuranceLinks({
            depart: first.date,
            back: last.date,
            adults: trip.adultos,
            seniors: trip.idosos,
            kidAges: trip.criancas,
          }),
        )
      : [];
  const lodgingOptions = [
    ...destinationData(destino).places.lodging.map((p) => ({
      id: p.id,
      name: p.name,
      area: regionLabelOf(destino, p.region ?? "", lang),
    })),
    ...[...destinationData(destino).extras.values()]
      .filter((p) => p.kind === "lodging")
      .map((p) => ({
        id: p.id,
        name: p.name,
        area: p.locality ?? regionLabelOf(destino, p.region ?? "", lang),
      })),
  ];
  // Map: next to the list on wide screens; "Lista | Mapa" on phones. View state only (not in the URL).
  const wide = useMediaQuery("(min-width: 1280px)");
  /** Below 760 px days 2+ show a preview; there the cut-off stops are inert (keyboard and screen readers skip them). */
  const phone = useMediaQuery("(max-width: 759px)");
  const [view, setView] = useState<"list" | "map">("list");
  // Journey history: each day that reached the middle of the screen, the days read to their last stop and the end of
  // the page, once per trip (the map view has no days on screen).
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const total = itinerary.days.length;
    const read = readTracker(`${destino}:${trip.dias}`, seenJourneyDays, (m) =>
      journey(m.kind, m.day ? { d: `${m.day} de ${total}` } : {}),
    );
    const middle = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && read.day(Number(e.target.id.slice(4)))),
      { rootMargin: "-30% 0px -30% 0px" },
    );
    const ends = new IntersectionObserver((entries) =>
      entries.forEach((e) => {
        const n = (e.target as HTMLElement).dataset.readEnd;
        if (n === "fim") read.pageEnd(e.isIntersecting);
        else read.dayEnd(Number(n), e.isIntersecting);
      }),
    );
    document.querySelectorAll('[id^="dia-"]').forEach((el) => /^dia-\d+$/.test(el.id) && middle.observe(el));
    document.querySelectorAll("[data-read-end]").forEach((el) => ends.observe(el));
    return () => {
      middle.disconnect();
      ends.disconnect();
      read.stop();
    };
  }, [daysLine, view]); // eslint-disable-line react-hooks/exhaustive-deps
  const [mapDay, setMapDay] = useState<number | null>(null);
  const mapDays: TripMapDay[] = itinerary.days.map((d, i) => ({
    number: d.number,
    label: I.mapDay(
      d.number,
      d.weekday.slice(0, 3),
      Number(d.date.slice(8, 10)),
    ),
    short: I.day(d.number),
    color: DAY_COLORS[i % DAY_COLORS.length]!,
    sectionId: `dia-${d.number}`,
    km: d.stops.reduce((sum, x) => sum + (x.travel?.km ?? 0), 0),
    stops: d.stops.map((x, k) => ({
      lat: x.place.geo.lat,
      lng: x.place.geo.lng,
      name: x.place.name,
      kind: kindLabelOf(x.place, lang),
      when: T.slot[x.slot],
      time: detailed && x.start ? `${x.start}–${x.end}` : null,
      travel: x.travel
        ? `~${x.travel.minutes} min · ${String(x.travel.km).replace(".", ",")} km ${k === 0 ? (sleepsHome ? I.fromHome(version.baseName) : I.fromLodging) : I.fromPrevious}`
        : null,
      region: areaLabelOf(destOf(x.place.id), { ...x.place, region: x.place.region ?? d.region }, lang),
      sunset: x.slot === "sunset" ? d.sunset : null,
      anchor: `parada-${d.number}-${x.slot}`,
    })),
  }));
  /**
   * Days 2+ collapsed on phones (interview, 07/12/2026: "muita informação"): a preview with the first stops, one tap
   * opens the day. Day 1 always open; "Abrir todos os dias" is remembered for the visit (sessionStorage). Only a CSS
   * class: below 760 px it hides the body; wider screens and print always show everything (the PDF is complete).
   */
  const [openDays, setOpenDays] = useState<ReadonlySet<number>>(
    () => new Set([1]),
  );
  const [allDaysOpen, setAllDaysOpen] = useState(false);
  useEffect(() => {
    try {
      if (sessionStorage.getItem(ALL_DAYS_KEY) === "1") setAllDaysOpen(true);
    } catch {}
  }, []);
  const openDay = useCallback(
    (n: number) =>
      setOpenDays((prev) => (prev.has(n) ? prev : new Set([...prev, n]))),
    [],
  );
  const isDayOpen = (n: number) => allDaysOpen || openDays.has(n);
  const toggleAllDays = () => {
    const next = !allDaysOpen;
    setAllDaysOpen(next);
    if (!next) setOpenDays(new Set([1]));
    try {
      if (next) sessionStorage.setItem(ALL_DAYS_KEY, "1");
      else sessionStorage.removeItem(ALL_DAYS_KEY);
    } catch {}
  };
  // Any in-page link to a day or a stop (DayNav, "Ver no roteiro", a shared #parada-… link) opens it before the jump.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      const id = a?.getAttribute("href")!.slice(1) ?? "";
      const n = dayOfAnchor(id);
      if (n !== null) flushSync(() => openDay(n));
    };
    document.addEventListener("click", onClick, true);
    const fromHash = dayOfAnchor(
      decodeURIComponent(window.location.hash.slice(1)),
    );
    if (fromHash !== null) {
      openDay(fromHash);
      requestAnimationFrame(() =>
        document
          .getElementById(window.location.hash.slice(1))
          ?.scrollIntoView({ block: "start" }),
      );
    }
    // The approval e-mail's link (#stay-<id>, 24/12/2026): the business sees its own card in Resumo.
    const hash = decodeURIComponent(window.location.hash.slice(1));
    if (hash.startsWith("stay-")) {
      setTimeout(() => document.getElementById(hash)?.closest("article, section")?.scrollIntoView({ block: "center" }), 300);
    }
    return () => document.removeEventListener("click", onClick, true);
  }, [openDay]);
  /**
   * The stop picked on the map or in the list (04/12/2026): the list glides to it, a highlight fades out on it
   * and its popup stays open on the map until the traveler scrolls the itinerary.
   */
  const [selectedStop, setSelectedStop] = useState<string | null>(null);
  /** The fading highlight: off and on again so picking the same stop twice replays it. */
  const [highlightStop, setHighlightStop] = useState<string | null>(null);
  /** Our own smooth scroll to the stop must not count as the traveler scrolling away. */
  const autoScrollUntil = useRef(0);
  /** Where the list stopped after our scroll: small nudges (the map's chip bar) do not count, ~a screen third does. */
  const settledAt = useRef<number | null>(null);
  const highlightTimer = useRef<number | undefined>(undefined);
  const showInList = (anchor: string) => {
    // A collapsed day (phone) opens first, so the scroll lands on the stop and not on the preview.
    const n = dayOfAnchor(anchor);
    if (n !== null) flushSync(() => openDay(n));
    setView("list");
    setSelectedStop(anchor);
    setHighlightStop(null);
    window.clearTimeout(highlightTimer.current);
    requestAnimationFrame(() => {
      setHighlightStop(anchor);
      highlightTimer.current = window.setTimeout(
        () => setHighlightStop(null),
        2600,
      );
      const el = document.getElementById(anchor);
      if (!el) return;
      // Ignore scroll events until our smooth scroll ends ("scrollend"; 3 s fallback where it is not supported).
      autoScrollUntil.current = Date.now() + 3000;
      const settle = () => {
        autoScrollUntil.current = Date.now() + 150;
        settledAt.current = window.scrollY;
        window.removeEventListener("scrollend", settle);
      };
      window.addEventListener("scrollend", settle);
      el.scrollIntoView({
        block: "center",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
    });
  };
  // Scrolling the itinerary (by hand) closes the popup of the picked stop.
  useEffect(() => {
    if (!selectedStop) return;
    settledAt.current = window.scrollY;
    const onScroll = () => {
      if (Date.now() <= autoScrollUntil.current) return;
      if (
        settledAt.current === null ||
        Math.abs(window.scrollY - settledAt.current) > 120
      )
        setSelectedStop(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [selectedStop]);
  useEffect(() => () => window.clearTimeout(highlightTimer.current), []);
  // "Dia a dia" + (phones) Lista | Mapa.
  const modeRow = (
          <div className={`${s.between} ${s.noPrint}`}>
            <h2 className={s.h3}>{I.dayByDay}</h2>
            {!wide && (
              <div
                className={s.segmented}
                role="group"
                aria-label={I.viewAs}
                data-tour="map"
                inert={!daysReady}
              >
                <button
                  type="button"
                  aria-pressed={view === "list"}
                  onClick={() => setView("list")}
                >
                  <Icon name="list" size={16} /> {I.list}
                </button>
                <button
                  type="button"
                  aria-pressed={view === "map"}
                  onClick={() => {
                    setView("map");
                    requestAnimationFrame(() =>
                      document
                        .querySelector(`.${s.tripMain}`)
                        ?.scrollIntoView({ block: "start" }),
                    );
                  }}
                >
                  <Icon name="map" size={16} /> {I.map}
                </button>
              </div>
            )}
          </div>
  );

  const tripMap = (
    <TripMap
      days={mapDays}
      base={{
        lat: itinerary.baseGeo.lat,
        lng: itinerary.baseGeo.lng,
        name: version.baseName,
      }}
      focusDay={mapDay}
      onFocusDay={setMapDay}
      followScroll={wide}
      onShowInList={showInList}
      selected={wide ? selectedStop : null}
    />
  );
  const navItems: DayNavItem[] = [
    ...itinerary.days.map((d, i) => ({
      id: `dia-${d.number}`,
      label: I.day(d.number),
      sub: `${d.weekday.slice(0, 3)} ${Number(d.date.slice(8, 10))}`,
      color: DAY_COLORS[i % DAY_COLORS.length],
      // Combined trip: the city on its first day and "→ city" on the moving day (ux-critic, 05/12/2026).
      ...(legs && combo
        ? {
            city:
              i === 0
                ? legs[0]!.name
                : i === combo.combo.movingDay
                  ? `→ ${legs[1]!.name}`
                  : undefined,
            groupStart: i === combo.combo.movingDay,
          }
        : {}),
    })),
    ...(ideaPlaces.length
      ? [{ id: "ideias", label: I.ideas(ideaPlaces.length) }]
      : []),
    { id: "resumo", label: I.summary },
    { id: "orcamento", label: I.budget },
  ];
  const lastDay = itinerary.days.length - 1;
  /** Day 1: when to leave home so the first stop still works (arrive, check in ~30 min, go out). */
  const arrivalPlan = (() => {
    // "Ida e volta" by period: the estimate the engine used, with its reason when it chose ("Me recomende").
    const out = itinerary.travel.outbound;
    if (out)
      return [
        I.leaveHomePeriod(out.leaveHome, out.arrive, minutesLabel(doorToDoor), out.afterMidnight, out.nextDay),
        out.reason,
      ]
        .filter(Boolean)
        .join(". ");
    const start = first?.leaveAt;
    if (!start || doorToDoor === 0) return null;
    const arriveAt = minutesOfDay(start) - 30;
    const leaveHome = arriveAt - doorToDoor;
    const hhmm = (m: number) => {
      const r = Math.round(m / 5) * 5;
      return `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
    };
    if (leaveHome < 5 * 60) return I.longTrip(minutesLabel(doorToDoor));
    return I.leaveHome(
      hhmm(leaveHome),
      hhmm(arriveAt),
      minutesLabel(doorToDoor),
    );
  })();
  const departureMinutes =
    itinerary.departure?.legs.reduce((sum, l) => sum + l.minutes, 0) ?? 0;
  const vehicle =
    version.arrival.mode === "flight"
      ? I.vehicle.flight
      : version.arrival.mode === "bus"
        ? I.vehicle.bus
        : I.vehicle.other;
  /** "Antes de ir": the same list on screen and in the PDF. */
  // On screen each booking item carries the same buttons as its block (a quick shortcut); the PDF gets the
  // text only (no affiliate links in the PDF).
  // "Reservar sua viagem" (07/12/2026): what to book, in order of how early it sells out. "Já tenho" comes from
  // "Já tenho reserva" (hosp, chega) or from a tap remembered on this device; the buttons are the blocks' own.
  const bookItems: BookItem[] = [
    ...(legs
      ? legStays.map(({ leg, offers }) => ({
          text: I.checkLodging(`${leg.version.baseName} (${leg.name})`),
          links: offers,
          kind: "hospedagem" as const,
          booked: false,
        }))
      : sleepsHome
        ? []
        : [
            {
              text: I.checkLodging(version.baseName),
              links: stayOffers,
              kind: "hospedagem" as const,
              booked: Boolean(itinerary.ownLodging),
            },
          ]),
    ...(version.arrival.mode === "flight"
      ? [
          {
            text: I.checkFlight(hubName(lang, destino, "airport")),
            links: arrivalOffers,
            kind: "voo" as const,
            booked: Boolean(trip.chega),
          },
        ]
      : []),
    ...(version.arrival.mode === "bus"
      ? [
          {
            text: I.checkBus(hubName(lang, destino, "bus")),
            links: arrivalOffers,
            // The buttons are here too: whoever buys from the list must know about the change of bus (ux-critic, 28/12/2026).
            hint: trip.chega || trip.parte ? undefined : (busHint ?? undefined),
            kind: "onibus" as const,
            booked: Boolean(trip.chega),
          },
        ]
      : []),
    ...(version.local === "rental_car"
      ? [
          {
            text: I.checkCar,
            links: carOffers,
            kind: "carro" as const,
            booked: false,
          },
        ]
      : []),
    ...(esimOffers.length > 0
      ? [
          {
            text: I.checkEsim,
            links: esimOffers,
            kind: "esim" as const,
            booked: false,
          },
        ]
      : []),
  ];
  const ticketsToCheck = [
    ...new Set(
      itinerary.days
        .flatMap((d) => d.stops)
        .filter(
          (st) =>
            st.place.kind === "attraction" &&
            placePrice(st.place, version.category, lang).kind === "check",
        )
        .map((st) => st.place.name),
    ),
  ].slice(0, 4);
  const checklistItems = [
    ...bookItems.filter((x) => !x.booked),
    hasSmallKids(trip) &&
    (version.local === "rental_car" || version.arrival.mode === "own_car")
      ? {
          text: (version.local === "rental_car"
            ? I.checkSeatRental
            : I.checkSeatOwn)(carSeats(trip.criancas, I.seats)),
          links: [],
          kind: null,
        }
      : null,
    // Pregnancy (07/12/2026): one line, no medical claim.
    trip.gest ? { text: I.checkPregnant, links: [], kind: null } : null,
    trip.criancas.includes(0) ? { text: I.checkBaby, links: [], kind: null } : null,
    trip.mobilidade && !sleepsHome ? { text: I.checkRoom, links: [], kind: null } : null,
    // A long drive with a pregnant traveler: stops on the road (travel-critic, 07/12/2026), no medical claim.
    // Stops every 2 hours only when a road leg takes that long (p00, PDF review 07/12/2026: a flyer got it for a 1h15 transfer).
    trip.gest &&
    itinerary.arrivalLegs.some(
      (l) =>
        (l.kind === "car" || l.kind === "bus" || l.kind === "transfer") &&
        l.minutes >= 120,
    )
      ? { text: I.checkPregnantRoad, links: [], kind: null }
      : null,
    // Paid places without a price (Beto Carrero, a winery, a boat): look up the ticket before leaving (PDF review, 07/12/2026).
    ...(ticketsToCheck.length
      ? [
          {
            text: I.checkTickets(ticketsToCheck.join(", ")),
            links: [],
            kind: null,
          },
        ]
      : []),
    { text: I.checkHours, links: [], kind: null },
  ].filter((x) => x !== null);
  // Crossing the border by road (E3): what the origin country's government asks, each line with its page and date.
  // On screen one closed item (ux-critic, 19/12/2026: four long lines were a fixed block); the PDF has no tap, so it gets them all.
  const border = borderNotices(origin ? originCountry(origin) : null, version.arrival.mode, trip.criancas.length > 0).map((n) => ({
    ...n,
    site: new URL(n.url).hostname.replace(/^www\./, ""),
    day: n.date.split("-").reverse().join("/"),
  }));
  const checklist = [...checklistItems.map((x) => x.text), ...border.map((n) => I.checkBorder(n.text, n.site, n.day))];
  // "Reserve pelos links…" only when a link there really pays us (otherwise the sentence would be false).
  // The tour's stop: the one highest on the screen, whatever it is, so the tour scrolls the least (tech lead,
  // 13/12/2026). Day 1 as a rule; the next day with a stop when day 1 is only the arrival.
  const tourStop = (() => {
    const d = itinerary.days.find((x) => x.stops.length);
    return d ? `${d.number}|${d.stops[0]!.slot}` : null;
  })();
  const anyPartner = checklistItems.some((x) =>
    x.links.some((l) => l.affiliate),
  );
  // Booking checklist (07/12/2026): one item per thing to book, with its status and the same buttons.
  const bookList =
    !viewOnly && bookItems.length > 0 ? (
      <BookChecklist
        items={bookItems}
        storageKey={`${destino}|${trip.inicio ?? trip.mes}|${trip.dias}`}
        anyPartner={anyPartner}
        replayKey={tuneRebuilt}
      />
    ) : null;

  return (
    <div className={s.stackLg}>
      <div className={`${s.tripLayout} ${wide ? s.tripLayoutMap : ""}`}>
        <aside className={s.tripAside}>
          <div
            className={`${s.exampleBanner} ${s.exampleBannerWide}`}
            role="note"
          >
            <Icon name="info" size={16} />
            <span>{I.examples}</span>
          </div>

          {viewOnly && (
            <div className={`${s.card} ${s.stackSm} ${s.noPrint}`} role="note">
              <strong>{I.shared}</strong>
              <span className={`${s.small} ${s.muted}`}>{I.sharedText}</span>
              <div className={s.row}>
                <Link
                  className={`${s.btnSoft} ${s.tapTarget}`}
                  href={`${ROTEIRO}?${new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => (k === "ver" || k === "salva" || k === "via" || v === undefined ? [] : [[k, Array.isArray(v) ? v[0]! : v] as [string, string]]))).toString()}`}
                >
                  {I.editCopy}
                </Link>
                {/* Whoever got the link plans their own trip: same destination and days, their own group. */}
                <Link
                  className={`${s.btn} ${s.tapTarget}`}
                  href={`${path("/planejar")}?${new URLSearchParams({ destino: trip.destino, dias: String(trip.dias) }).toString()}`}
                >
                  {I.makeYours}
                </Link>
              </div>
            </div>
          )}
          <header
            data-tour="summary"
            className={`${s.card} ${s.stackSm} ${s.enter}`}
          >
            <span className={s.overline}>{version.title}</span>
            <h1 className={s.h2}>
              {I.title(
                legs ? legs.map((l) => l.name).join(" + ") : town,
                trip.dias,
              )}
            </h1>
            {!combo &&
              trip.com &&
              trip.com !== trip.destino &&
              trip.destino !== "auto" && (
                // Asked for two cities but it does not hold (too few days, or Bombinhas without a car): say why.
                <p
                  className={`${s.small} ${s.warn}`}
                  style={{ margin: 0 }}
                  role="note"
                >
                  {comboPair(trip.destino, trip.com)?.needsCar &&
                  noCarChosen(trip.locomocao)
                    ? I.comboNeedsCar(destinationOf(trip.com).shortName)
                    : I.comboNeedsDays(
                        destinationOf(trip.com).shortName,
                        comboMinDays(
                          trip.destino,
                          trip.com,
                          trip.inicio
                            ? Number(trip.inicio.slice(5, 7))
                            : trip.mes,
                          trip.criancas,
                        ) ?? 5,
                      )}
                </p>
              )}
            {legs && combo && (
              <p className={`${s.small} ${s.comboBand}`} style={{ margin: 0 }}>
                <Icon name="route" size={16} />
                <span>
                  {I.comboBand(
                    legs[0]!.name,
                    combo.combo.movingDay + 1,
                    legs[1]!.name,
                  )}
                </span>
              </p>
            )}
            <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
              {[
                first && last
                  ? t.common.dateRange(
                      shortDate(first.date, T),
                      shortDate(last.date, T),
                    )
                  : null,
                legs || sleepsHome ? null : version.baseName,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {/* What this trip uses, at a glance (tech lead, 08/12/2026): the same tags as the suggestion cards. */}
            <ul className={s.tripTags} aria-label={I.tripTags}>
              <li className={s.badge}>
                <Icon name="users" size={14} />
                {t.common.people(people)}
                {trip.criancas.length > 0 && I.kidsTag(trip.criancas.length)}
              </li>
              <li className={s.badge}>
                <Icon name={ARRIVAL_ICON[version.arrival.mode] ?? "mapPin"} size={14} />
                {version.arrival.mode === "local"
                  ? t.suggestions.local
                  : version.arrival.mode === "flight"
                    ? t.suggestions.flight
                    : t.suggestions.road(
                        version.arrival.mode === "bus",
                        // The drive goes to the lodging's town (São Joaquim is not Urubici): same number as the way home.
                        Math.round(version.arrival.mode === "own_car" ? doorToDoor / 60 : version.arrival.hours),
                      )}
              </li>
              <li className={s.badge}>
                <Icon name={LOCAL_ICON[version.local] ?? "route"} size={14} />
                {T.local[version.local]}
              </li>
              <li className={s.badge}>
                <Icon name="wallet" size={14} />
                {sleepsHome ? I.mealsLevel(categoryLabel(version.category, lang)) : categoryLabel(version.category, lang)}
              </li>
              {trip.pet && <li className={s.badge}>{t.planner.pet}</li>}
              {trip.mobilidade && <li className={s.badge}>{t.planner.mobility}</li>}
              {trip.gest && <li className={s.badge}>{t.planner.pregnant}</li>}
            </ul>
            <div className={s.row} style={{ alignItems: "baseline" }}>
              <span className={s.price}>{rangeLabel(totalRange)}</span>
              <span className={`${s.small} ${s.muted}`}>
                {rangeLabel(perPersonRange)} {t.common.perPerson}
              </span>
            </div>
            {/* Wide screens: the left column lost its "Orçamento" shortcut, so the price leads to the split
                (product-critic, approved by the tech lead on 07/12/2026). */}
            {wide && daysReady && (
              <a
                href="#orcamento"
                className={`${s.linkBtn} ${s.small}`}
                // Opens the split too (tech lead, 08/12/2026).
                onClick={() => {
                  const split = document.getElementById("divisao-custos");
                  if (split instanceof HTMLDetailsElement) split.open = true;
                }}
              >
                {I.seeBudgetSplit}
              </a>
            )}
            {/* Phones: the "valores de exemplo" notice lives under the price instead of a banner on top (ux-critic, 07/12/2026). */}
            <span className={`${s.tiny} ${s.muted} ${s.examplesInline}`}>
              {I.examples}
            </span>
            {/* Which stops they are is in the budget: one tap away. */}
            {(costs.unpriced?.length ?? 0) > 0 && (
              <a href="#orcamento" className={`${s.linkBtn} ${s.linkBtnTiny}`}>
                {t.suggestions.unpriced(costs.unpriced!.length)}
              </a>
            )}
            {itinerary.dateChoice && first && last && (
              <details className={`${s.details} ${s.small}`}>
                <summary>{I.whyDates}</summary>
                <ul className={s.checklist} style={{ paddingBottom: 8 }}>
                  {itinerary.dateChoice.reasons.map((r) => (
                    <li key={r}>
                      <Icon name="check" size={16} />
                      {r}
                    </li>
                  ))}
                  <li className={s.muted}>
                    <Icon name="info" size={16} />
                    {I.noPriceCompare}
                  </li>
                </ul>
                <Link
                  className={`${s.link} ${s.otherDatesLink}`}
                  href={`${path("/planejar")}?${tripQuery({ ...trip, rec: false })}#datas`}
                  scroll={false}
                  transitionTypes={["back"]}
                >
                  {I.otherDates}
                </Link>
              </details>
            )}
            {!viewOnly && (
              <SaveTrip
                savedId={salva ?? null}
                facts={{
                  query: stateQuery,
                  destino: destino,
                  dias: trip.dias,
                  mes: trip.inicio ? null : trip.mes,
                  inicio: trip.inicio ?? null,
                  people: travelerCount(trip),
                }}
                defaultName={I.tripName(
                  town === destination.name ? destination.shortName : town,
                  T.months[
                    Number(
                      (
                        first?.date ??
                        `2000-${String(trip.mes).padStart(2, "0")}`
                      ).slice(5, 7),
                    ) - 1
                  ]!,
                  trip.criancas.length > 0,
                )}
                icon={<Icon name="bookmark" size={18} />}
              />
            )}
          </header>

          {/* Desktop with the map beside (07/12/2026, tech lead): the days are the chips on the map, so the left
              column keeps the trip card and "Reservar sua viagem"; below 1280 px the day bar stays here and the
              booking list sits in the itinerary column. */}
          {wide ? bookList : <DayNav items={navItems} paused={!daysReady} />}
        </aside>

        <div className={s.tripMain}>
          {!wide && modeRow}
          {/* One toolbar row: time format + "Ajustar" (its panel opens below, full width). */}
          <div
            className={`${s.tripToolbar} ${s.noPrint}`}
            style={!wide && view === "map" ? { display: "none" } : undefined}
          >
            {!viewOnly && (
              <TuneToggle
                trip={draftTrip}
                open={tuneOpen}
                pendingChanges={draftTrip !== trip && tripQuery(draftTrip) !== tripKey}
                onToggle={toggleTune}
                icon={<Icon name="sliders" size={16} />}
              />
            )}
            {/* After any edit, "Desfazer alterações" sits in this row (tech lead, 08/12/2026: its own line wasted space). */}
            {/* Not while Personalizar is open: its choices are a draft until "Aplicar e ver roteiro". */}
            {changed && !viewOnly && !tuneOpen && (
              <UndoLink
                className={`${s.helpBtn} ${s.undoBtn}`}
                short
                href={undoHref}
                onAsk={askUndo}
              />
            )}
            {!viewOnly && (
              <button
                type="button"
                className={s.helpBtn}
                onClick={() => {
                  setTourFull(true);
                  setTourOpen(true);
                }}
                aria-label={t.tour.reopen}
                title={t.tour.reopen}
              >
                <Icon name="help" size={18} />
                <span className={s.helpLabel}>{t.tour.help}</span>
              </button>
            )}
          </div>
          {/* Wide: the toolbar lines up with the map's day chips; the title goes below (07/12/2026). */}
          {wide && modeRow}
          {/* After any edit, one quiet line to go back (the toast with the same link leaves after a few seconds). */}

          {/* Their answers and the way to change them (02/01/2027): without this line the itinerary read as
              generic. On phones it comes after day 1, which must stay on the first screen. */}
          {!viewOnly && daysReady && !tuneOpen && wide && answersLine}
          {/* What they asked for, first thing: the day of each ask, or why it is out (28/12/2026). */}
          {!viewOnly && daysReady && !(!wide && view === "map") && (
            <AskedLines items={asks} ideas={itinerary.unplaced.length > 0} />
          )}

          {/* Phones: days 2+ start as a preview; one switch opens them all (remembered for the visit). */}
          {itinerary.days.length > 1 && view === "list" && !tuneOpen && (
            <button
              type="button"
              className={`${s.linkBtn} ${s.daysToggle} ${s.noPrint}`}
              aria-pressed={allDaysOpen}
              onClick={toggleAllDays}
            >
              <Icon name="chevronDown" size={16} />
              {allDaysOpen ? I.allDaysClose : I.allDaysOpen}
            </button>
          )}

          {/* Days (or, on phones, the map view) */}
          {!wide && view === "map" ? (
            <div className={s.tripMapFull}>{tripMap}</div>
          ) : (
            <FlipCard
              flipped={tuneOpen && !viewOnly}
              onTurned={onTuneTurned}
              back={
                <ReplaceContext value={setTuneDraft}>
                  <TuneFace
                    trip={draftTrip}
                    total={costs.total}
                    extra={{
                      versao: version.id,
                      horarios: detailed ? undefined : "periodos",
                      salva,
                      ideias: base.ideias,
                    }}
                    changed={draftTrip !== trip && tripQuery(draftTrip) !== tripKey}
                    swapped={swapped}
                    onDone={closeTune}
                    budgetFlush={budgetFlush}
                    icon={<Icon name="sliders" size={18} />}
                  />
                </ReplaceContext>
              }
              front={itinerary.days.map((day, dayIndex) => {
                const f = forecast?.days.get(day.date);
                return (
                  <Fragment key={day.number}>
                  <section
                    id={`dia-${day.number}`}
                    className={`${s.card} ${s.day} ${dayIndex < 2 ? s.enter : ""} ${isDayOpen(day.number) ? "" : s.dayCollapsed}`}
                    style={{ ["--i" as string]: dayIndex + 1 }}
                  >
                    <div className={s.dayHead}>
                      <div className={s.row}>
                        <span
                          className={s.dayNumber}
                          style={{
                            background:
                              DAY_COLORS[dayIndex % DAY_COLORS.length],
                            color: "#fff",
                          }}
                        >
                          {I.day(day.number)}
                        </span>
                        <span className={`${s.small} ${s.muted}`}>
                          {day.weekday.slice(0, 3)}, {shortDate(day.date, T)} ·{" "}
                          {combo && dayIndex === combo.combo.movingDay
                            ? `${legs![0]!.name} → ${legs![1]!.name}`
                            : regionLabelOf(
                                dayDest(dayIndex),
                                day.region,
                                lang,
                              )}
                        </span>
                      </div>
                      <h3 className={s.h2} style={{ fontSize: 21 }}>
                        {day.title}
                      </h3>
                      <div className={s.metaRow}>
                        {day.light && (
                          // "Dia mais leve" (06/12/2026): the tag says it, the reason and the way out stay behind a tap.
                          <details className={s.lightDay}>
                            <summary>
                              <Icon name="sun" size={15} />
                              {I.lightDay}
                            </summary>
                            <span>
                              {own(I.lightDayWhy)}{" "}
                              {!viewOnly && (
                                <StateLink
                                  className={s.link}
                                  href={`${ROTEIRO}?${tripQuery({ ...trip, folga: "nao" }, { versao: version.id })}`}
                                  onTap={() =>
                                    track(
                                      "ritmo-normal",
                                      destino,
                                      `${destino}:${trip.dias}`,
                                    )
                                  }
                                >
                                  {I.lightDayOff}
                                </StateLink>
                              )}
                            </span>
                          </details>
                        )}
                        {detailed &&
                        (day.leaveAt || itinerary.travel.outbound) &&
                        dayIndex === 0 &&
                        arrivalPlan ? (
                          <span>
                            <Icon name="clock" size={15} />
                            {arrivalPlan}
                          </span>
                        ) : detailed && day.leaveAt ? (
                          <span>
                            <Icon name="clock" size={15} />
                            {(sleepsHome ? I.leaveHomeAt : I.leaveLodging)(day.leaveAt)}
                          </span>
                        ) : null}
                        {alertsOn(forecast?.alerts ?? [], day.date).map((a) => (
                          <span key={a.id} className={s.weatherAlert}>
                            <Icon name="alert" size={15} />
                            {I.alertShort(a.title, a.severity)}
                          </span>
                        ))}
                        {f ? (
                          <span>
                            <Icon
                              name={rainyDay(f) ? "cloudRain" : "cloudSun"}
                              size={15}
                            />
                            {forecastLine(f, t, lang)}
                          </span>
                        ) : day.rainChance !== null &&
                          !(dayIndex === 0 && !day.stops.length && itinerary.travel.outbound) ? (
                          <span>
                            <Icon name="umbrella" size={15} />
                            {I.rainChance(Math.round(day.rainChance * 100))}
                          </span>
                        ) : null}
                        {(() => {
                          // Two at a glance, the rest behind a tap (28/12/2026: up to five per day read as noise). The PDF prints all.
                          const line = (tip: string) => (
                            <span key={tip}>
                              <Icon name={tip === T.tips.sunset(day.sunset) ? "sunset" : "lightbulb"} size={15} />
                              {tip}
                            </span>
                          );
                          const glance = Math.max(TIPS_SHOWN, day.mustRead);
                          const shown = day.tips.length > glance + 1 ? glance : day.tips.length;
                          return (
                            <>
                              {day.tips.slice(0, shown).map(line)}
                              {day.tips.length > shown && (
                                <details className={s.moreTips} data-qa-more-tips="">
                                  <summary>{I.moreTips(day.tips.length - shown)}</summary>
                                  <div>{day.tips.slice(shown).map(line)}</div>
                                </details>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Collapsed on a phone (09/12/2026, tech lead): the day's first stop shows, faded out, with
                        "Ver dia completo" under it; tapping the faded part opens the day too. */}
                    <div
                      className={s.dayBody}
                      id={`dia-${day.number}-corpo`}
                      data-qa-preview={phone && !isDayOpen(day.number) ? "" : undefined}
                    >
                    <div
                      className={s.timeline}
                      inert={phone && !isDayOpen(day.number) ? true : undefined}
                    >
                      {combo && dayIndex === combo.combo.movingDay && (
                        // The drive between the cities, between the first city's morning and the second's afternoon.
                        <div
                          className={s.transferRow}
                          style={{
                            order:
                              combo.combo.legs[0]!.itinerary.days.at(-1)!.slots
                                .length,
                          }}
                        >
                          <Icon
                            name={combo.combo.transfer.byCar ? "car" : "bus"}
                            size={18}
                          />
                          <span>
                            <strong>
                              {I.transferTitle(
                                combo.combo.transfer.fromCity,
                                combo.combo.transfer.toCity,
                              )}
                            </strong>
                            <br />
                            <span className={s.muted}>
                              {I.transferLine(
                                combo.combo.transfer.leaveAt,
                                minutesLabel(combo.combo.transfer.minutes),
                                combo.combo.transfer.km,
                                combo.combo.transfer.to,
                              )
                                .split("\n")
                                .map((line, k) => (
                                  <Fragment key={k}>
                                    {k > 0 && <br />}
                                    {line}
                                  </Fragment>
                                ))}
                              {combo.combo.transfer.byCar
                                ? ""
                                : ` ${I.transferBus}`}
                            </span>
                            {combo.combo.transfer.heavyTraffic && (
                              <span
                                className={`${s.small} ${s.muted}`}
                                style={{ display: "block", marginTop: 4 }}
                              >
                                {I.transferTraffic}
                              </span>
                            )}
                            {combo.combo.transfer.lunchOnRoad && (
                              <span
                                className={s.small}
                                style={{ display: "block", marginTop: 4 }}
                              >
                                {I.transferLunch}
                              </span>
                            )}
                            {combo.combo.transfer.mountain && (
                              <span
                                className={`${s.small}`}
                                style={{
                                  display: "block",
                                  marginTop: 4,
                                  fontWeight: 600,
                                }}
                              >
                                {I.transferMountain}
                              </span>
                            )}
                            {combo.combo.transfer.busToBombinhas && (
                              <span
                                className={`${s.small}`}
                                style={{
                                  display: "block",
                                  marginTop: 4,
                                  fontWeight: 600,
                                }}
                              >
                                {I.transferNoCarBombinhas}
                              </span>
                            )}
                          </span>
                        </div>
                      )}
                      {day.free.map((slot) => (
                        <div
                          key={`free-${slot}`}
                          className={s.freeSlot}
                          style={{ order: day.slots.indexOf(slot) }}
                        >
                          <span>
                            <strong>{T.slot[slot]}</strong> · {I.freeTime}
                          </span>
                          {!viewOnly && (
                            <StateLink
                              className={`${s.linkBtn} ${s.noPrint}`}
                              href={editHref(
                                setSlotPins(
                                  itinerary,
                                  { day: dayIndex, slot },
                                  null,
                                ),
                              )}
                            >
                              {I.suggest}
                            </StateLink>
                          )}
                        </div>
                      ))}
                      {day.stops.map((stop, i) => {
                        // On the moving day the gap after lunch is the drive, not free time.
                        const afterDrive =
                          combo !== null &&
                          dayIndex === combo.combo.movingDay &&
                          i ===
                            combo.combo.legs[0]!.itinerary.days.at(-1)!.stops
                              .length;
                        const free =
                          detailed && i > 0 && !afterDrive
                            ? freeMinutes(day.stops[i - 1]!, stop)
                            : 0;
                        return (
                          <div
                            key={stop.slot}
                            id={`parada-${day.number}-${stop.slot}`}
                            className={`${s.timelineItem} ${highlightStop === `parada-${day.number}-${stop.slot}` ? s.stopSelected : ""} ${wide ? s.stopPickable : ""}`}
                            style={{ order: day.slots.indexOf(stop.slot) }}
                            // Next to the map: a click on the stop (not on its buttons or links) shows it there.
                            onClick={(e) => {
                              if (
                                !wide ||
                                (e.target as HTMLElement).closest(
                                  "a, button, summary, input, select, textarea, details[open] > :not(summary)",
                                )
                              )
                                return;
                              showInList(`parada-${day.number}-${stop.slot}`);
                            }}
                          >
                            {/* After the drive the leg from the new lodging reads as from lunch: the transfer card says it. */}
                            {!afterDrive && (stop.travel || free >= 90) && (
                              <div
                                className={s.connector}
                                aria-hidden={!stop.travel}
                                data-qa-link
                              >
                                <span />
                                <span data-qa-rail />
                                <span>
                                  {/* Each part stays whole and the "·" goes between parts (ux-critic, 07/12/2026). */}
                                  {free >= 90 ? (
                                    <span className={s.leg}>
                                      <Icon name="hourglass" size={14} />
                                      <span>
                                        {I.idle(
                                          minutesLabel(
                                            Math.floor(free / 30) * 30,
                                          ),
                                          stop.slot === "dinner",
                                        )}
                                      </span>
                                    </span>
                                  ) : null}
                                  {stop.travel && (
                                    <span className={s.leg}>
                                      <Icon
                                        name={
                                          version.local === "public_transit"
                                            ? "bus"
                                            : "car"
                                        }
                                        size={14}
                                      />
                                      <span>
                                        ~{stop.travel.minutes}
                                        {"\u00a0min"}
                                        {i === 0 ? ` ${sleepsHome ? I.fromHome(version.baseName) : I.fromLodging}` : ""}
                                        {/* Next door (0 km after rounding): no "· 0 km". */}
                                        {stop.travel.km >= 0.1 && (
                                          <span className={s.nowrap}>
                                            {" · "}
                                            {stop.travel.km.toLocaleString(locale)}
                                            {"\u00a0km"}
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                  )}
                                </span>
                              </div>
                            )}
                            {/* Only the swapped stop turns (split-flap); stops that merely moved snap into place. */}
                            <ViewTransition
                              name={`stop-${dayIndex}-${stop.slot}`}
                              update={
                                pendingSwap?.day === dayIndex &&
                                pendingSwap.slot === stop.slot
                                  ? { swap: "vt-swap", default: "none" }
                                  : pendingFade
                                    ? { swap: "vt-edit", default: "none" }
                                    : "none"
                              }
                              enter={
                                pendingFade
                                  ? { swap: "vt-edit", default: "none" }
                                  : "none"
                              }
                              exit={
                                pendingFade
                                  ? { swap: "vt-edit", default: "none" }
                                  : "none"
                              }
                              share={
                                pendingSwap?.day === dayIndex &&
                                pendingSwap.slot === stop.slot
                                  ? { swap: "vt-swap", default: "none" }
                                  : "none"
                              }
                              default="none"
                            >
                              <StopView
                                tour={tourStop === `${day.number}|${stop.slot}`}
                                stop={stop}
                                detailed={detailed}
                                category={version.category}
                                editable={!viewOnly}
                                swapHref={(() => {
                                  const ring = swapRing(
                                    `${ringKey}|${dayIndex}|${stop.slot}`,
                                    stop.place.id,
                                    stop.alternatives,
                                  );
                                  const next = nextInRing(ring, stop.place.id, placedIds);
                                  return next
                                    ? swapHref(
                                        dayIndex,
                                        { slot: stop.slot },
                                        next,
                                        stop.requested
                                          ? stop.place.id
                                          : undefined,
                                      )
                                    : null;
                                })()}
                                ring={swapRing(
                                  `${ringKey}|${dayIndex}|${stop.slot}`,
                                  stop.place.id,
                                  stop.alternatives,
                                )}
                                onSwap={() =>
                                  (pendingSwap = {
                                    day: dayIndex,
                                    slot: stop.slot,
                                    from: stop.place.name,
                                    drinks: isAboutDrinks(stop.place),
                                  })
                                }
                                onNoSwap={() =>
                                  note.current?.show(I.noSwapNote(stop.place.name))
                                }
                                freeHref={editHref(
                                  setSlotPins(
                                    itinerary,
                                    { day: dayIndex, slot: stop.slot },
                                    FREE_SLOT,
                                  ),
                                  ideias,
                                  stop.requested ? stop.place.id : undefined,
                                )}
                                freeNote={I.freeNote(
                                  day.number,
                                  T.slot[stop.slot],
                                )}
                                ideaHref={editHref(
                                  setSlotPins(
                                    itinerary,
                                    { day: dayIndex, slot: stop.slot },
                                    FREE_SLOT,
                                  ),
                                  [...ideias, stop.place.id],
                                  stop.requested ? stop.place.id : undefined,
                                )}
                                ideaNote={I.ideaNote(stop.place.name)}
                                moves={moveTargets(itinerary, {
                                  day: dayIndex,
                                  slot: stop.slot,
                                }).map((to) => {
                                  const there = itinerary.days[to.day]!;
                                  const occupant = there.stops.find(
                                    (x) => x.slot === to.slot,
                                  );
                                  return {
                                    day: there.number,
                                    slot: T.slot[to.slot],
                                    swapWith: occupant
                                      ? occupant.place.name
                                      : null,
                                    note: I.moveNote(
                                      stop.place.name,
                                      there.number,
                                      T.slot[to.slot],
                                    ),
                                    href: editHref(
                                      movePins(
                                        itinerary,
                                        { day: dayIndex, slot: stop.slot },
                                        to,
                                      ),
                                    ),
                                  };
                                })}
                                photo={photoOf(
                                  destOf(stop.place.id),
                                  stop.place.id,
                                )}
                                city={townOf(destOf(stop.place.id), stop.place.region)}
                                destino={destOf(stop.place.id)}
                                pin={{
                                  number: i + 1,
                                  color:
                                    DAY_COLORS[dayIndex % DAY_COLORS.length]!,
                                }}
                              />
                            </ViewTransition>
                          </div>
                        );
                      })}
                      {day.idea && (
                        // Same order as the lunch: after it in the DOM, so it sits between the lunch and the next stop.
                        <div
                          className={s.freeSlot}
                          style={{ order: day.slots.indexOf("lunch") }}
                          data-qa-idea
                        >
                          <span>
                            <strong>{I.ideaAfternoon}</strong>
                            <br />
                            {I.ideaLine(
                              day.idea.name,
                              day.idea.kind,
                              day.idea.km < 0.15
                                ? null
                                : day.idea.km.toFixed(1).replace(".", ","),
                            )}
                            {day.idea.note && (
                              <>
                                <br />
                                {day.idea.note}
                              </>
                            )}
                          </span>
                          {!viewOnly && (
                            <StateLink
                              className={`${s.linkBtn} ${s.noPrint}`}
                              href={editHref(ideaPins(itinerary, dayIndex))}
                              aria-label={I.ideaAddLabel(day.idea.name)}
                            >
                              {I.ideaAdd}
                            </StateLink>
                          )}
                        </div>
                      )}
                      {!day.stops.length && !day.free.length && (
                        <p className={s.muted}>
                          {dayIndex === 0 && itinerary.travel.outbound
                            ? I.arrivalOnlyDay
                            : dayIndex === itinerary.days.length - 1 && itinerary.departure
                              ? I.leavingDay
                              : I.restDay}
                        </p>
                      )}
                      {/* Inside the timeline: a closed day on a phone clips it, so only an open day counts as read. */}
                      <span className={s.readEnd} data-read-end={day.number} aria-hidden />
                    </div>
                    {!isDayOpen(day.number) && (
                      <span
                        className={s.previewHit}
                        aria-hidden
                        onClick={() => openDay(day.number)}
                      />
                    )}
                    </div>
                    {!isDayOpen(day.number) && (
                      <button
                        type="button"
                        className={`${s.dayPreview} ${s.noPrint}`}
                        aria-expanded={false}
                        aria-controls={`dia-${day.number}-corpo`}
                        onClick={() => openDay(day.number)}
                      >
                        {I.openDay}
                        <Icon name="chevronDown" size={16} />
                      </button>
                    )}
                    <div className={`${s.dayTools} ${s.noPrint}`}>
                      {day.stops.length > 0 && (
                        <button
                          type="button"
                          className={`${s.linkBtn} ${s.tapTarget}`}
                          onClick={() => {
                            setMapDay(day.number);
                            if (!wide) {
                              setView("map");
                              requestAnimationFrame(() =>
                                document
                                  .querySelector(`.${s.tripMain}`)
                                  ?.scrollIntoView({ block: "start" }),
                              );
                            }
                          }}
                        >
                          <Icon name="map" size={16} /> {I.seeOnMap}
                        </button>
                      )}
                      {day.stops.length > 0 && (
                        <a
                          className={`${s.linkBtn} ${s.tapTarget}`}
                          href={dayRouteUrl(
                            dayIndex === 0 && itinerary.arrivalLegs.length
                              ? null
                              : itinerary.baseGeo,
                            day.stops.map((x) => x.place.geo),
                            version.local,
                          )!}
                          {...EXT}
                        >
                          <Icon name="route" size={16} /> {I.dayRoute}
                          <NewTab />
                        </a>
                      )}
                      {!viewOnly && (
                        <AddPlace
                          dayLabel={I.day(day.number)}
                          catalog={catalog}
                          inTrip={
                            new Set(
                              itinerary.days.flatMap((d) =>
                                d.stops.map((x) => x.place.id),
                              ),
                            )
                          }
                          slots={day.slots.map((slot) => ({
                            slot,
                            label: T.slot[slot],
                            occupant:
                              day.stops.find((x) => x.slot === slot)?.place
                                .name ?? null,
                          }))}
                          fits={(slot, entry) => roleFor(slot, entry) !== null}
                          hrefFor={(slot, placeId) =>
                            editHref(
                              addPins(
                                itinerary,
                                { day: dayIndex, slot },
                                placeId,
                              ),
                            )
                          }
                          onAdd={(name) =>
                            noteEdit(I.addedNote(name, day.number))
                          }
                          ideaHrefFor={(placeId) =>
                            editHref(pinsOf(itinerary), [...ideias, placeId])
                          }
                          onIdea={(name) => noteEdit(I.ideaNote(name))}
                          onOpen={needExtras}
                          icon={<Icon name="plus" size={16} />}
                        />
                      )}
                    </div>

                    {dayIndex === lastDay && itinerary.departure && (
                      <div className={s.departure}>
                        <div className={s.between}>
                          <strong className={s.iconLine}>
                            <Icon name="flagReturn" size={18} />
                            {I.goingHome}
                          </strong>
                          <span className={s.badge}>
                            ~
                            {t.common.doorToDoor(
                              minutesLabel(departureMinutes),
                            )}
                          </span>
                        </div>
                        <ul className={s.legs}>
                          {itinerary.departure.legs.map((leg) => (
                            <li key={leg.label}>
                              <Icon name={legIcon(leg)} size={18} />
                              <span>
                                {leg.label}
                                {leg.km !== null ? (
                                  <span className={s.muted}>
                                    {" "}
                                    · {Math.round(leg.km)} km
                                  </span>
                                ) : null}
                              </span>
                              <span>~{minutesLabel(leg.minutes)}</span>
                            </li>
                          ))}
                        </ul>
                        {itinerary.travel.back ? (
                          <p className={s.small} style={{ margin: 0 }}>
                            {I.backPeriod(itinerary.travel.back.leave)}
                            {itinerary.travel.back.reason
                              ? ` ${itinerary.travel.back.reason}.`
                              : ""}{" "}
                            {!viewOnly && (
                              <button
                                type="button"
                                className={`${s.linkBtn} ${s.noPrint}`}
                                onClick={editTravel}
                              >
                                {I.changeTravel}
                              </button>
                            )}
                          </p>
                        ) : itinerary.departure.assumed ? (
                          <p
                            className={`${s.tiny} ${s.muted}`}
                            style={{ margin: 0 }}
                          >
                            {I.assumedLeave(
                              itinerary.departure.leaveAt,
                              vehicle,
                              itinerary.departure.rideFrom,
                            )}{" "}
                            {!viewOnly && (
                              <button
                                type="button"
                                className={`${s.linkBtn} ${s.noPrint}`}
                                onClick={editTravel}
                              >
                                {I.setTime}
                              </button>
                            )}
                          </p>
                        ) : (
                          <p className={`${s.small}`} style={{ margin: 0 }}>
                            {I.leaveAt[0]}
                            <strong>{itinerary.departure.leaveAt}</strong>
                            {I.leaveAt[1]}
                            {vehicle}
                            {I.leaveAt[2]}
                            {trip.parte}
                            {I.leaveAt[3]}
                          </p>
                        )}
                      </div>
                    )}

                    {day.rainPlan && (
                      <ViewTransition
                        name={`rain-${dayIndex}`}
                        update={
                          pendingRainSwap?.day === dayIndex && Date.now() < pendingRainSwap.until
                            ? { swap: "vt-swap", default: "none" }
                            : "none"
                        }
                        default="none"
                      >
                      <div className={s.rainRow}>
                        <Icon name="cloudRain" size={18} />
                        <span style={{ flex: 1 }}>
                          {I.ifRain}{" "}
                          <a
                            className={s.link}
                            href={reviewsUrl(
                              day.rainPlan,
                              townOf(destOf(day.rainPlan.id), day.rainPlan.region ?? day.region),
                            )}
                            {...EXT}
                          >
                            {day.rainPlan.name}
                            <NewTab />
                          </a>
                          <span className={s.muted}>
                            {own(
                              I.covered(
                                regionLabelOf(
                                  destOf(day.rainPlan.id),
                                  day.rainPlan.region ?? day.region,
                                  lang,
                                ),
                                day.rainFarKm,
                              ),
                            )}
                          </span>
                        </span>
                        {day.rainSwapTo && (
                          <StateLink
                            className={`${s.action} ${s.noPrint}`}
                            href={swapHref(dayIndex, "rain", day.rainSwapTo)}
                            onTap={() =>
                              (pendingRainSwap = {
                                day: dayIndex,
                                until: Date.now() + 4000,
                              })
                            }
                          >
                            <Icon name="shuffle" size={16} />
                            {I.swap}
                          </StateLink>
                        )}
                      </div>
                      </ViewTransition>
                    )}
                    {/* Where the reading ends (26/12/2026): the same PDF as the bar's button. */}
                    {dayIndex === lastDay && (
                      <div className={`${s.pdfEnd} ${s.noPrint}`}>
                        <span className={`${s.small} ${s.muted}`}>{t.actions.endPdf}</span>
                        <button type="button" className={s.btnSoft} onClick={() => window.dispatchEvent(new Event(PDF_EVENT))}>
                          <Icon name="download" size={18} /> {t.actions.pdf}
                        </button>
                      </div>
                    )}
                  </section>
                  {!viewOnly && daysReady && !wide && dayIndex === 0 && answersLine}
                  </Fragment>
                );
              })}
            />
          )}

          <div className={s.tripBelow} hidden={!daysReady}>
          {/* Ideas: places kept aside, to put into any day later */}
          {ideaPlaces.length > 0 && !viewOnly && !(!wide && view === "map") && (
            <section
              id="ideias"
              className={`${s.card} ${s.stack} ${s.day} ${s.noPrint}`}
              aria-labelledby="ideias-titulo"
            >
              <h2 id="ideias-titulo" className={s.h3}>
                {I.ideasTitle}
              </h2>
              <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                {I.ideasText}
              </p>
              <ul className={s.ideaList}>
                {ideaPlaces.map((idea) => {
                  const spots = itinerary.days.flatMap((d, dayIndex) =>
                    d.slots
                      .filter((slot) => roleFor(slot, idea) !== null)
                      .map((slot) => {
                        const occupant = d.stops.find((x) => x.slot === slot)
                          ?.place.name;
                        return {
                          key: `${d.number}-${slot}`,
                          label: I.ideaSpot(
                            d.number,
                            T.slot[slot],
                            occupant ?? null,
                            d.free.includes(slot),
                          ),
                          href: editHref(
                            addPins(
                              itinerary,
                              { day: dayIndex, slot },
                              idea.id,
                            ),
                            ideias.filter((x) => x !== idea.id),
                          ),
                          note: I.addedNote(idea.name, d.number),
                          anchor: `parada-${d.number}-${slot}`,
                        };
                      }),
                  );
                  return (
                    <li key={idea.id}>
                      <span>
                        <strong>
                          {itinerary.unplaced.find((u) => u.id === idea.id)
                            ?.name ?? idea.name}
                        </strong>
                        <span className={s.muted}>
                          {" "}
                          · {idea.stroll ? t.add.stroll : T.kind[idea.kind]}
                          {unplacedIds.includes(idea.id) ? I.unplacedTag : ""}
                        </span>
                      </span>
                      <span
                        className={s.row}
                        style={{ gap: 12, flexWrap: "wrap" }}
                      >
                        {spots.length > 0 && (
                          <details className={s.moveMenu}>
                            <summary>
                              <Icon name="calendar" size={16} />
                              {I.putInDay}
                            </summary>
                            <ul>
                              {spots.map((x) => (
                                <li key={x.key}>
                                  <StateLink
                                    href={x.href}
                                    onTap={() => noteEdit(x.note, x.anchor)}
                                  >
                                    {x.label}
                                  </StateLink>
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        <StateLink
                          className={`${s.linkBtn} ${s.small}`}
                          href={editHref(
                            pinsOf(itinerary),
                            ideias.filter((x) => x !== idea.id),
                          )}
                        >
                          {I.removeIdea}
                        </StateLink>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Summary: weather, arrival and where to stay */}
          <section
            id="resumo"
            className={`${s.stack} ${s.day}`}
            aria-labelledby="resumo-titulo"
          >
            <h2 id="resumo-titulo" className={s.h3}>
              {I.summary}
            </h2>
            {!viewOnly && (
              <DayTripCard
                offer={combo ? null : dayTripOffer(trip, version, itinerary)}
                destino={destino}
                addHref={(place) =>
                  `${ROTEIRO}?${tripQuery({ ...trip, quero: [...trip.quero, place] }, { ...base, pular: skipped.join(",") || undefined })}`
                }
              />
            )}

            {!viewOnly && (
              <TourCard
                offer={combo ? null : tourOffer(trip, version, itinerary)}
                destino={destino}
                addHref={(kind) =>
                  `${ROTEIRO}?${tripQuery({ ...trip, inclui: [...trip.inclui, kind] }, { ...base, pular: skipped.join(",") || undefined })}`
                }
              />
            )}

            <div className={`${s.card} ${s.stack}`}>
              {forecast && (
                <>
                  <h3 className={s.h3}>{I.forecastTitle}</h3>
                  <ul className={`${s.legs} ${s.forecastList}`}>
                    {itinerary.days.map((d) => {
                      const f = forecast.days.get(d.date);
                      return (
                        <li key={d.date}>
                          <Icon
                            name={rainyDay(f) ? "cloudRain" : "cloudSun"}
                            size={18}
                          />
                          <span>
                            {I.forecastDay(d.number, dateLabel(d.date, t, T))}
                          </span>
                          <span>
                            {f ? forecastLine(f, t, lang) : I.noForecast}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  {tripAlerts.length > 0 && (
                    <div className={s.stackSm}>
                      <h4 className={s.h3} style={{ fontSize: 15 }}>
                        {I.alertsTitle}
                      </h4>
                      <ul className={s.weatherAlertList}>
                        {tripAlerts.map((a) => (
                          <li
                            key={a.id}
                            className={s.weatherAlertItem}
                            style={{ borderColor: a.color }}
                          >
                            <strong>
                              {a.title} · {a.severity}
                            </strong>
                            <span className={`${s.small} ${s.muted}`}>
                              {I.alertWhen(a.from, a.to)}
                            </span>
                            {a.risk && (
                              <span className={s.small}>{a.risk}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                      <p
                        className={`${s.tiny} ${s.muted}`}
                        style={{ margin: 0 }}
                      >
                        {I.alertsSource}{" "}
                        <a href="https://alertas2.inmet.gov.br/" {...EXT}>
                          INMET
                          <NewTab />
                        </a>
                      </p>
                    </div>
                  )}
                  <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                    {I.forecastSource(
                      version.baseName,
                      new Date(forecast.fetchedAt).toLocaleString(locale, {
                        timeZone: destination.timezone,
                        dateStyle: "short",
                        timeStyle: "short",
                      }),
                    )}
                  </p>
                  <hr className={s.divider} />
                </>
              )}
              {climate ? (
                <details className={s.details}>
                  <summary>
                    {I.climateOf(
                      T.months[
                        (first ? Number(first.date.slice(5, 7)) : trip.mes) - 1
                      ]!,
                    )}
                    <span
                      className={`${s.small} ${s.muted}`}
                      style={{ fontWeight: 400, marginLeft: 6 }}
                    >
                      {I.climateShort(
                        Math.round(climate.temp_min_c),
                        Math.round(climate.temp_max_c),
                        Math.round(climate.rainy_days),
                      )}
                    </span>
                  </summary>
                  <div className={s.climate}>
                    <div className={s.stat}>
                      <Icon name="thermometer" size={18} />
                      <span className={s.statValue}>
                        {Math.round(climate.temp_min_c)}°–
                        {Math.round(climate.temp_max_c)}°
                      </span>
                      <span className={s.statLabel}>{I.avgTemp}</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="waves" size={18} />
                      <span className={s.statValue}>
                        {climate.sea_temp_c !== null
                          ? `${Math.round(climate.sea_temp_c)}°`
                          : "—"}
                      </span>
                      <span className={s.statLabel}>{I.sea}</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="cloudRain" size={18} />
                      <span className={s.statValue}>
                        {I.rainyDays(Math.round(climate.rainy_days))}
                      </span>
                      <span className={s.statLabel}>{I.rainyDaysLabel}</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="umbrella" size={18} />
                      <span className={s.statValue}>
                        {climate.precipitation_mm} mm
                      </span>
                      <span className={s.statLabel}>{I.rainMm}</span>
                    </div>
                  </div>
                  <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                    {I.climateSource(
                      climate.period.from.slice(0, 4),
                      climate.period.to.slice(0, 4),
                      regionLabelOf(destino, climate.region, lang),
                      climate.sea_period
                        ? climate.sea_period.from.slice(0, 4)
                        : null,
                    )}
                  </p>
                </details>
              ) : (
                <p className={s.muted}>{I.noClimate}</p>
              )}
              {itinerary.windNote && (
                <div className={s.callout}>
                  <Icon name="wind" size={18} />
                  <span>{itinerary.windNote}</span>
                </div>
              )}
              {itinerary.seasonNote && (
                <div className={s.warn}>
                  <Icon name="alert" size={18} />
                  <span>{itinerary.seasonNote}</span>
                </div>
              )}
              {itinerary.notices.map((n) => (
                <div key={n.id} className={s.warn}>
                  <Icon name="alert" size={18} />
                  <span>
                    {n.text}{" "}
                    {n.source.local ? (
                      <span className={s.tiny}>
                        {I.noticeLocal(n.source.checked)}
                      </span>
                    ) : (
                      <a
                        href={n.source.url}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className={`${s.tiny} ${s.link}`}
                      >
                        {I.noticeSource(n.source.label, n.source.checked)}
                      </a>
                    )}
                  </span>
                </div>
              ))}
              {itinerary.warnings.map((w) => (
                <div key={w} className={s.warn}>
                  <Icon name="alert" size={18} />
                  <span>{w}</span>
                </div>
              ))}
            </div>

            <div className={`${s.card} ${s.stack}`}>
              <div className={s.between}>
                <h3 className={s.h3}>{version.arrival.label}</h3>
                {doorToDoor > 0 && (
                  <span className={s.badge}>
                    ~{t.common.doorToDoor(minutesLabel(doorToDoor))}
                  </span>
                )}
              </div>
              {itinerary.arrivalLegs.length > 0 && (
                <ul className={s.legs}>
                  {itinerary.arrivalLegs.map((leg) => (
                    <li key={leg.label}>
                      <Icon name={legIcon(leg)} size={18} />
                      <span>
                        {leg.label}
                        {leg.km !== null ? (
                          <span className={s.muted}>
                            {" "}
                            · {Math.round(leg.km)} km
                          </span>
                        ) : null}
                      </span>
                      <span>~{minutesLabel(leg.minutes)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {!viewOnly && version.arrival.mode !== "local" && (
                <p className={`${s.small} ${s.noPrint}`} style={{ margin: 0 }}>
                  {arrivalPlan && itinerary.travel.outbound ? `${arrivalPlan}. ` : ""}
                  <button
                    type="button"
                    className={s.linkBtn}
                    onClick={editTravel}
                  >
                    {I.changeTravel}
                  </button>
                </p>
              )}
              {arrivalTag && <Price tag={arrivalTag} />}
              {arrivalOffers.length + carOffers.length + esimOffers.length >
                0 && (
                <p
                  className={`${s.tiny} ${s.muted} ${s.noPrint}`}
                  style={{ margin: 0 }}
                >
                  {t.offers.note}
                </p>
              )}
              {arrivalOffers.length > 0 && (
                <Offers
                  title={
                    version.arrival.mode === "flight"
                      ? I.searchFlights
                      : I.searchBus
                  }
                  hint={busHint || undefined}
                  links={arrivalOffers}
                  kind={version.arrival.mode === "flight" ? "voo" : "onibus"}
                />
              )}
              {busHint && !arrivalOffers.length && !trip.chega && !trip.parte && (
                <p className={`${s.small} ${s.muted} ${s.noPrint}`} style={{ margin: 0 }}>
                  {busHint}
                </p>
              )}
              {carOffers.length > 0 && (
                <Offers
                  title={
                    version.arrival.mode === "flight"
                      ? I.searchCar(destination.hubs.airport.iata ?? "")
                      : I.searchCarCity(
                          carPickupCity(destination.hubs.airport.iata) ??
                            destination.name,
                          destination.name,
                        )
                  }
                  links={carOffers}
                  kind="carro"
                />
              )}
              {esimOffers.length > 0 && (
                <Offers
                  title={I.esimTitle}
                  hint={I.esimHint}
                  links={esimOffers}
                  kind="esim"
                />
              )}
              <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                {I.estimate(
                  version.arrival.reason,
                  version.arrival.mode === "flight",
                  destination.roadFactor.toString().replace(".", ","),
                )}
              </p>
            </div>

            {!viewOnly && (
              <MyBookings
                savedId={salva ?? null}
                facts={{
                  query: stateQuery,
                  destino,
                  dias: trip.dias,
                  mes: trip.inicio ? null : trip.mes,
                  inicio: trip.inicio ?? null,
                  people: travelerCount(trip),
                }}
                defaultName={I.tripName(
                  town === destination.name ? destination.shortName : town,
                  T.months[
                    Number(
                      (
                        first?.date ??
                        `2000-${String(trip.mes).padStart(2, "0")}`
                      ).slice(5, 7),
                    ) - 1
                  ]!,
                  false,
                )}
                lodgings={lodgingOptions}
                onOpen={needExtras}
                current={{
                  hosp: trip.hosp ?? null,
                  chega: trip.chega ?? null,
                  parte: trip.parte ?? null,
                }}
                mode={version.arrival.mode}
                icons={{
                  ticket: <Icon name="ticket" size={18} />,
                  mail: <Icon name="mail" size={16} />,
                }}
              />
            )}

            {legs &&
              legStays.map(({ leg, offers }) => (
                <div key={leg.destino} className={`${s.card} ${s.stack}`}>
                  <div className={s.stackSm} style={{ gap: 2 }}>
                    <h3 className={s.h3}>
                      {I.whereToStayIn(leg.name, leg.version.baseName)}
                    </h3>
                    <Price tag={lodgingPrice(leg.version.category, lang, people)} />
                  </div>
                  <p className={s.small} style={{ margin: 0 }}>
                    {I.stayPitchDays(
                      leg.version.pitch,
                      leg.firstDay + 1,
                      leg.firstDay + leg.days,
                      categoryLabel(leg.version.category, lang),
                    )}
                  </p>
                  {offers.length > 0 && (
                    <Offers
                      title={I.searchStay(leg.version.baseName)}
                      links={offers}
                      kind="hospedagem"
                    />
                  )}
                </div>
              ))}
            {!legs && (
              <div className={`${s.card} ${s.stack}`}>
                <div className={s.stackSm} style={{ gap: 2 }}>
                  <h3 className={s.h3}>
                    {itinerary.ownLodging
                      ? I.ownLodging(itinerary.ownLodging.name)
                      : sleepsHome
                        ? I.sleepHome
                        : I.whereToStay(version.baseName)}
                  </h3>
                  {!itinerary.ownLodging && !sleepsHome && (
                    <Price tag={lodgingPrice(version.category, lang, people)} />
                  )}
                </div>
                {!itinerary.ownLodging && (
                  <p className={s.small} style={{ margin: 0 }}>
                    {sleepsHome
                      ? I.sleepHomeText
                      : I.stayPitch(
                          version.pitch,
                          categoryLabel(version.category, lang),
                        )}
                  </p>
                )}
                {/* Registered lodgings on top of the booking buttons (24/12/2026); nothing at all when none fits. */}
                <RegisteredStays
                  cards={itinerary.registered}
                  destino={destino}
                  neighborhoodName={(id) => destinationData(destino).neighborhoods.find((n) => n.id === id)?.name ?? null}
                  trip={{
                    city: destination.name,
                    adultos: trip.adultos,
                    idosos: trip.idosos,
                    criancas: trip.criancas,
                    dates: trip.inicio && itinerary.days.length ? { from: itinerary.days[0]!.date, to: itinerary.days.at(-1)!.date } : null,
                    month: T.months[(itinerary.days[0] ? Number(itinerary.days[0].date.slice(5, 7)) : trip.mes) - 1] ?? "",
                    days: itinerary.days.length || trip.dias,
                    travel:
                      version.arrival.mode === "local"
                        ? null
                        : {
                            mode: trip.chegada === "own_car" ? "car" : trip.chegada === "bus" || trip.chegada === "flight" ? trip.chegada : null,
                            from: `${origin.name}, ${origin.region}`,
                          },
                    pet: trip.pet,
                    accessible: trip.mobilidade,
                  }}
                  needs={{ pet: trip.pet, mobilidade: trip.mobilidade, kids: trip.criancas.length > 0 }}
                  tripKey={`${version.id}|${trip.dias}|${trip.de ?? ""}|${trip.adultos}|${trip.criancas.join(".")}`}
                />
                {itinerary.ownLodging ? (
                  <p
                    className={`${s.small} ${s.savedBadge}`}
                    style={{ margin: 0 }}
                  >
                    <Icon name="house" size={16} />
                    <span>
                      {I.booked[0]}
                      <strong>{itinerary.ownLodging.name}</strong>
                      {I.booked[1]}
                    </span>
                  </p>
                ) : sleepsHome ? (
                  stayOffers.length > 0 && (
                    <details className={`${s.details} ${s.small}`}>
                      <summary>{I.sleepHomeAway}</summary>
                      <Offers
                        title={I.searchStay(version.baseName)}
                        links={stayOffers}
                        kind="hospedagem"
                      />
                    </details>
                  )
                ) : (
                  stayOffers.length > 0 && (
                    <>
                      {arrivalOffers.length +
                        carOffers.length +
                        esimOffers.length ===
                        0 && (
                        <p
                          className={`${s.tiny} ${s.muted}`}
                          style={{ margin: 0 }}
                        >
                          {t.offers.note}
                        </p>
                      )}
                      <Offers
                        title={I.searchStay(version.baseName)}
                        links={stayOffers}
                        kind="hospedagem"
                      />
                    </>
                  )
                )}
                {itinerary.lodging.length > 0 && !itinerary.ownLodging && !sleepsHome && (
                  <details className={`${s.details} ${s.small}`}>
                    <summary>{I.mappedLodging}</summary>
                    <ul className={s.plainList}>
                      {itinerary.lodging.map((p) => (
                        <li key={p.id}>
                          {/* One link per lodging, "Reservar no Booking" (tech lead, 04/12/2026: reviews and site links were noise). */}
                          <strong>{p.name}</strong>{" "}
                          <span className={s.muted}>
                            ·{" "}
                            {[
                              T.lodgingType[p.tags.tourism ?? ""] ??
                                I.lodgingFallback,
                              ...lodgingFacts(p, I),
                            ].join(" · ")}
                          </span>
                          {/* Interview 04/12/2026: every suggested lodging can be booked through our link. */}
                          {(() => {
                            const offer = lodgingOffer(p.name);
                            return offer ? (
                              <span className={s.offerShortcutWrap}>
                                {" · "}
                                <OfferLink
                                  link={offer}
                                  kind="hospedagem"
                                  className={s.offerShortcut}
                                  text={t.offers.reserveAt}
                                />
                              </span>
                            ) : null;
                          })()}
                        </li>
                      ))}
                    </ul>
                    <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                      {itinerary.lodging.some((p) => p.tags["roteirosc:owner"]) ? I.lodgingSourceOwner : I.lodgingSource}
                    </p>
                  </details>
                )}
              </div>
            )}
            {cityGuide && (
              <p className={`${s.small} ${s.guideLine}`}>
                <Icon name="bookOpen" size={16} />
                <a
                  className={s.link}
                  href={cityGuide.href}
                  target="_blank"
                  rel="noopener"
                >
                  {cityGuide.label}
                  <NewTab />
                </a>
              </p>
            )}
            {tripGuides(
              trip,
              itinerary.days,
              itinerary.climate,
              guides[destino]?.byTopic,
            ).map((g) => (
              <p key={g.href} className={`${s.small} ${s.guideLine}`}>
                <Icon name="bookOpen" size={16} />
                <a
                  className={s.link}
                  href={g.href}
                  target="_blank"
                  rel="noopener"
                >
                  {g.label}
                  <NewTab />
                </a>
              </p>
            ))}
          </section>

          {/* Budget */}
          <section
            id="orcamento"
            className={`${s.card} ${s.stack} ${s.day}`}
          >
            <h2 className={s.h3}>
              {I.howWeSplit(trip.orcamento ? fmt(trip.orcamento) : null)}
            </h2>
            <details className={s.details} id="divisao-custos">
              <summary>{I.splitDetail}</summary>
              <div className={s.stack} style={{ paddingBottom: 8 }}>
                {costs.lines.map((l) => (
                  <div key={l.key} className={s.stackSm}>
                    <div className={s.costRow}>
                      <span>
                        {l.label}{" "}
                        <span className={`${s.small} ${s.muted}`}>
                          · {lineDetail(l, costs.unpriced, I)}
                        </span>
                      </span>
                      <strong>{lineValue(l, costs.unpriced, I)}</strong>
                    </div>
                    <div className={s.barTrack}>
                      <div
                        className={s.bar}
                        style={{ width: `${(l.value / maxLine) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
                <div className={s.costRow}>
                  <span>{I.reserve}</span>
                  <strong>R$ {fmt(costs.reserve)}</strong>
                </div>
              </div>
            </details>
            <div className={s.costRow} style={{ fontSize: 18 }}>
              <strong>{I.total}</strong>
              <strong>{rangeLabel(totalRange)}</strong>
            </div>
            {lang === "es" && <DollarHint range={totalRange} className={`${s.small} ${s.muted}`} />}
            {changed && (
              <span className={`${s.tiny} ${s.muted}`}>{I.costsUpdated}</span>
            )}
            {costs.gap !== null &&
              (costs.gap > 0 ? (
                <div className={s.warn}>
                  <Mascot mood="worried" size={34} />
                  <span>
                    {I.overBudget[0]}
                    <strong>R$ {fmt(costs.gap)}</strong>
                    {I.overBudget[1]}{" "}
                    <Link
                      className={s.link}
                      href={`${path("/planejar/sugestoes")}?${tripQuery(trip)}`}
                      transitionTypes={["back"]}
                    >
                      {I.makeFit}
                    </Link>
                    {!viewOnly && (
                      <>
                        {" · "}
                        <button
                          type="button"
                          className={`${s.linkBtn} ${s.noPrint}`}
                          onClick={editBudget}
                        >
                          {t.tune.budget.edit}
                        </button>
                      </>
                    )}
                  </span>
                </div>
              ) : (
                <div className={s.callout}>
                  <Icon name="piggyBank" size={18} />
                  <span>{fitText(costs, trip.orcamento, I)}</span>
                </div>
              ))}
          </section>

          {/* Booking checklist (07/12/2026): in the left column on wide screens, here otherwise. */}
          {!wide && bookList}

          {/* Checklist */}
          <section className={`${s.card} ${s.stack}`}>
            <h2 className={s.h3}>{I.beforeYouGo}</h2>
            <ul className={s.checklist}>
              {checklistItems
                .filter((item) => viewOnly || !item.kind)
                .map((item) => (
                  <li key={item.text}>
                    <Icon name="check" size={16} />
                    <span>
                      {item.text}
                      {item.kind && item.links.length > 0 && !viewOnly && (
                        // One discreet shortcut after the item: our partner when the item has one, else the first option.
                        <span className={`${s.noPrint} ${s.offerShortcutWrap}`}>
                          {/* A trip with a change of bus needs every ticket, not one of them. */}
                          {(item.links[0]!.route
                            ? item.links
                            : [item.links.find((l) => l.affiliate) ?? item.links[0]!]
                          ).map((l, i) => (
                            <Fragment key={l.url}>
                              {" · "}
                              <OfferLink
                                link={l}
                                kind={item.kind!}
                                className={s.offerShortcut}
                                text={l.route ? () => t.offers.ticket(i + 1, item.links.length, l.route!) : t.offers.reserveAt}
                              />
                            </Fragment>
                          ))}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              {border.length > 0 && (
                <li>
                  <Icon name="check" size={16} />
                  <details>
                    <summary>{I.borderTitle(border.length)}</summary>
                    <ul className={s.stack} style={{ paddingLeft: 0, listStyle: "none", marginTop: 8 }}>
                      {border.map((n) => (
                        <li key={n.text} style={{ display: "block" }}>
                          {n.text}{" "}
                          <a href={n.url} target="_blank" rel="noopener noreferrer" className={`${s.small} ${s.muted}`}>
                            {I.borderSource(n.site, n.day)}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              )}
              {insuranceOffers.length > 0 && !viewOnly && (
                <li className={s.noPrint}>
                  <Icon name="shield" size={16} />
                  <span>
                    {I.checkInsurance(trip.idosos > 0)}
                    {/* Own line (ux-critic, 12/12/2026): the link never dangles after a wrapped sentence. */}
                    <span className={s.offerShortcutLine}>
                      <OfferLink
                        link={insuranceOffers[0]!}
                        kind="seguro"
                        className={s.offerShortcut}
                        text={t.offers.quoteAt}
                        star
                      />
                    </span>
                  </span>
                </li>
              )}
            </ul>
            {insuranceOffers.some((l) => l.affiliate) && !viewOnly && (
              <p className={`${s.tiny} ${s.muted} ${s.noPrint}`} style={{ margin: 0 }}>
                {t.offers.partnerShort}
              </p>
            )}
          </section>

          {!viewOnly && (
            <FeedbackBox
              destino={destination.id}
              dias={trip.dias}
              via="tela"
              sinal={engaged ?? undefined}
            />
          )}

          <div className={`${s.between} ${s.noPrint}`}>
            <Link
              className={s.linkBtn}
              href={`${path("/planejar/sugestoes")}?${tripQuery(trip)}`}
              transitionTypes={["back"]}
            >
              <Icon name="arrowLeft" size={16} />
              {I.otherVersions}
            </Link>
          </div>
          <span className={s.readEnd} data-read-end="fim" aria-hidden />
          </div>
        </div>
        {wide && (
          <aside className={`${s.tripMapSide} ${s.noPrint}`} data-tour="map">
            {tripMap}
          </aside>
        )}
      </div>

      {!viewOnly && (
        <RoteiroTour
          open={tourOpen}
          full={tourFull}
          onClose={() => setTourOpen(false)}
          partner={anyPartner}
          bookKinds={bookItems.map((x) => x.kind)}
          onPrepare={(step) => {
            // Phones: days 2+ are folded; the tour's stop must be open before it is measured.
            const n = tourStop ? Number(tourStop.split("|")[0]) : null;
            if ((step === "stop" || step === "swap" || step === "menu") && n !== null) openDay(n);
          }}
        />
      )}
      <UndoDialog ref={undoDialog} onConfirm={() => replaceUrl(undoHref)} />
      <div className={`${s.bottomBar} ${s.noPrint}`}>
        <SwapNote
          ref={note}
          undoHref={undoHref}
          onSee={showInList}
          onAskUndo={askUndo}
        />
        {!viewOnly && <PersonalizeTip open={tuneOpen} busy={tourOpen} destino={destino} onOpen={tuneFromTop} />}
        <Actions
          title={I.shareTitle(town === destination.name ? destination.shortName : town, version.title)}
          icons={{
            download: <Icon name="download" size={18} />,
            share: <Icon name="share" size={18} />,
            check: <Icon name="check" size={18} />,
            whatsapp: <Icon name="message" size={16} />,
            loader: <Icon name="loader" size={18} />,
          }}
        />
      </div>

      <PrintView
        trip={trip}
        itinerary={itinerary}
        version={version}
        destinationName={
          legs ? legs.map((l) => l.name).join(" + ") : town
        }
        people={people}
        totalRange={totalRange}
        perPersonRange={perPersonRange}
        arrivalPlan={arrivalPlan}
        arrivalText={
          arrivalTag
            ? `${priceText(arrivalTag, T)} · ${version.arrival.reason}.`
            : `${version.arrival.reason}.`
        }
        doorToDoor={doorToDoor}
        checklist={checklist}
        regionLabel={(id, dayIndex = 0, placeId) =>
          regionLabelOf(placeId ? destOf(placeId) : dayDest(dayIndex), id, lang)
        }
        detailed={detailed}
        edited={edited}
      />
    </div>
  );
});

/** A price tag as plain text (the PDF has no icons or chips). */
const priceText = (tag: PriceTag, T: DomainText) =>
  tag.kind === "range"
    ? `${tag.min === 0 ? T.price.upTo(fmt(tag.max)) : rangeLabel([tag.min, tag.max])} ${tag.unit}${tag.source ? ` ${T.price.sourceShort(tag.source)}` : ""}`.trim()
    : tag.label;

/**
 * The PDF: its own A4 layout from the same itinerary, hidden on screen and the only thing printed.
 * Objective on paper: cover with the essentials, then each day as a table (time · place · why · cost),
 * the budget and the checklist. No photos (they lazy-load and do not help offline), no edit controls.
 */
/** The seats the kids need by age (bebê-conforto, cadeirinha, assento de elevação), joined with " / ". */
const ASKED_SHOWN = 3;
/** Tips of a day that stay in sight; one more alone never hides behind a tap. */
const TIPS_SHOWN = 2;
/** "Suas respostas: sem pressa, comida típica · Ajustar": the whole line opens Personalizar. Without answers the
    button right above is enough. */
function AnswersLine({ words, onEdit }: { words: string[]; onEdit: () => void }) {
  const { t } = useI18n();
  const I = t.itinerary;
  if (!words.length) return null;
  return (
    <button type="button" className={`${s.answers} ${s.noPrint}`} data-qa-answers="" onClick={onEdit}>
      <strong>{I.answers}</strong> {words.join(", ")}{"\u00a0· "}<span>{I.answersEdit}</span>
    </button>
  );
}

/** "Você pediu": each ask with a link to its day; what did not fit says why. Nothing asked, nothing shown. */
function AskedLines({ items, ideas }: { items: Asked[]; ideas: boolean }) {
  const { t, lang } = useI18n();
  const I = t.itinerary;
  const B = textOf(lang).brief;
  if (!items.length) return null;
  const found = items.filter((a) => a.days.length);
  const missing = items.filter((a) => !a.days.length);
  const row = (list: Asked[]) =>
    list.map((a, i) => (
      <Fragment key={a.key}>
        {i > 0 && " · "}
        {a.label} (
        {a.everyDay
          ? B.everyDay
          : a.days.map((d, j) => (
              <Fragment key={d.n}>
                {j > 0 && ", "}
                <a href={`#parada-${d.n}-${d.slot}`} className={s.linkBtn}>
                  {I.askedDay(d.n)}
                </a>
              </Fragment>
            ))}
        )
      </Fragment>
    ));
  return (
    <div className={`${s.asked} ${s.noPrint}`} data-qa-asked="">
      {found.length > 0 && (
        <p>
          <strong>{I.asked}</strong> {row(found.slice(0, ASKED_SHOWN))}
        </p>
      )}
      {found.length > ASKED_SHOWN && (
        <details>
          <summary>{I.askedMore(found.length - ASKED_SHOWN)}</summary>
          <p>{row(found.slice(ASKED_SHOWN))}</p>
        </details>
      )}
      {missing.length > 0 && (
        <p className={s.noteText} role="status">
          <strong>{I.askedMissing}</strong> {missing.map((a) => `${a.label} (${a.reason})`).join(" · ")}
          {ideas && (
            <>
              {" "}
              <a href="#ideias" className={s.linkBtn}>
                {I.seeIdeas}
              </a>
            </>
          )}
        </p>
      )}
    </div>
  );
}

function carSeats(
  ages: readonly number[],
  S: UiText["itinerary"]["seats"],
): string {
  const kinds = [
    ages.some((a) => a < 1) && S.baby,
    ages.some((a) => a >= 1 && a < 4) && S.child,
    ages.some((a) => a >= 4 && a < 8) && S.booster,
  ].filter((x): x is string => Boolean(x));
  return kinds.length ? kinds.join(" / ") : S.child;
}

/** The verdict under the total (screen and PDF), from the range's top; "over" has its own block (PDF review, 07/12/2026). */
function fitText(
  costs: { total: number; unpriced?: string[] },
  budget: number | undefined,
  I: UiText["itinerary"],
): string | null {
  const fit = budgetFit(costs.total, budget);
  if (!fit || fit.kind === "over") return null;
  if (fit.kind === "maybe") return I.fitsTop(fmt(fit.overTop));
  const unpriced = costs.unpriced ?? [];
  const names = unpriced.slice(0, 3).join(", ") + (unpriced.length > 3 ? I.moreUnpriced(unpriced.length - 3) : "");
  return names
    ? I.fitsIfTickets(names, fmt(fit.slack))
    : I.fits(fmt(fit.slack));
}

/**
 * What a cost line is made of. "Passeios" names, right there, the stops that may cost something and have no price in
 * our data (tech lead, 13/12/2026: "3 a confirmar" did not say what, nor whether there was something to do).
 */
function lineDetail(
  l: CostLine,
  unpriced: readonly string[] | undefined,
  I: UiText["itinerary"],
): string {
  if (l.key !== "activities" || !unpriced?.length) return l.detail;
  const names =
    unpriced.length > 4
      ? I.andMore(unpriced.slice(0, 3).join(", "), unpriced.length - 3)
      : unpriced.join(", ");
  return l.value === 0 ? I.unpriced(names) : `${l.detail}. ${I.unpriced(names)}`;
}

/** A cost line's value: "Passeios" at R$ 0 reads "2 sem preço" or "Grátis", never "R$ 0". */
function lineValue(
  l: CostLine,
  unpriced: readonly string[] | undefined,
  I: UiText["itinerary"],
): string {
  // How many stops are still to price shows next to the value, so every swap, "Deixar livre" or "Adicionar"
  // moves this line (tech lead, 08/12/2026) without inventing a ticket price.
  if (l.key !== "activities") return `R$ ${fmt(l.value)}`;
  if (!unpriced?.length) return l.value === 0 ? I.allFree : `R$ ${fmt(l.value)}`;
  return l.value === 0
    ? I.toConfirmCount(unpriced.length)
    : I.plusToConfirm(`R$ ${fmt(l.value)}`, unpriced.length);
}

type PrintViewProps = {
  trip: TripParams;
  itinerary: Itinerary;
  version: Version;
  destinationName: string;
  people: number;
  totalRange: [number, number];
  perPersonRange: [number, number];
  arrivalPlan: string | null;
  arrivalText: string | null;
  doorToDoor: number;
  checklist: string[];
  /** With a place, the city is the place's own (the moving day of a combined trip has two). */
  regionLabel: (id: string, dayIndex?: number, placeId?: string) => string;
  detailed: boolean;
  edited: boolean;
};

const PrintView = memo(function PrintView({
  trip,
  itinerary,
  version,
  destinationName,
  people,
  totalRange,
  perPersonRange,
  arrivalPlan,
  arrivalText,
  doorToDoor,
  checklist,
  regionLabel,
  detailed,
  edited,
}: PrintViewProps) {
  const pCombo =
    "combo" in itinerary ? (itinerary as ComboItinerary).combo : null;
  const costs = pCombo
    ? comboCosts(trip, itinerary as ComboItinerary)
    : itineraryCosts(trip, itinerary);
  const sleepsHome = version.arrival.mode === "local" && !itinerary.ownLodging;
  const first = itinerary.days[0];
  const last = itinerary.days[itinerary.days.length - 1];
  const { climate } = itinerary;
  const { lang, t, T, locale } = useI18n();
  const own = (text: string) => (sleepsHome ? textOf(lang).fromStart(text) : text);
  const P = t.print;
  const [onlineUrl, setOnlineUrl] = useState<string | null>(null);
  // Short link + QR code (short-link.ts), prepared by "Baixar PDF"; Ctrl+P keeps the long link.
  const [shortLink, setShortLink] = useState<ShortLink | null>(null);
  const [qrTick, setQrTick] = useState(0);
  const [today, setToday] = useState("");
  useEffect(() => {
    // Shared "só para ver" link (via /r, counted as via=pdf), so whoever gets the PDF opens the current
    // version without edit controls. Rebuilt before printing: swaps change the URL after mount.
    const update = () => setOnlineUrl(viewLink("pdf"));
    const onShort = () => {
      setShortLink(currentShortLink());
      setQrTick((n) => n + 1); // the QR renderer is loaded now: draw the day maps' codes even without a short link
    };
    update();
    window.addEventListener("beforeprint", update);
    window.addEventListener(SHORT_LINK_EVENT, onShort);
    // The day maps' QR codes also for Ctrl+P / the browser's Print (iPhone): the renderer loads when idle.
    const idle =
      window.requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 1500));
    idle(() => void loadQr().then((ok) => ok && setQrTick((n) => n + 1)));
    setToday(new Date().toLocaleDateString(locale));
    return () => {
      window.removeEventListener("beforeprint", update);
      window.removeEventListener(SHORT_LINK_EVENT, onShort);
    };
  }, [locale]);
  // "Esse roteiro ajudou?" from paper: /avaliar with the itinerary's short code when there is one.
  const feedbackPath = `${lang === "es" ? "/es" : ""}/avaliar`;
  const feedbackCode = shortLink?.url.match(/\/r\/([0-9A-Za-z]+)/)?.[1];
  const feedbackUrl = `${SITE.url}${feedbackPath}?via=pdf${feedbackCode ? `&r=${feedbackCode}` : ""}`;
  const feedbackLabel = `roteirosc.com.br${feedbackPath}`;
  const V = t.itinerary.vehicle;
  const vehicle = (mode: Version["arrival"]["mode"]) =>
    mode === "flight" ? V.flight : mode === "bus" ? V.bus : V.other;
  const dayUrls = itinerary.days.map((d, i) =>
    dayRouteUrl(
      i === 0 && itinerary.arrivalLegs.length ? null : itinerary.baseGeo,
      d.stops.map((x) => x.place.geo),
      version.local,
    ),
  );
  // Our own SVG from uqr (coordinates only), drawn once "Baixar PDF" loaded it (shortLink changes then).
  const dayQrs = qrTick ? dayUrls.map((u) => (u ? qrSvg(u) : null)) : [];
  // The app link as a QR: the short link when "Baixar PDF" made one, else the long view link (Ctrl+P, or the short-link
  // service down: the p00 PDF had no QR at all, PDF review 07/12/2026).
  const longQr = !shortLink && qrTick && onlineUrl ? qrSvg(onlineUrl) : null;
  const coverQr = shortLink
    ? { svg: shortLink.qrSvg, url: shortLink.url, label: shortLink.label }
    : longQr && onlineUrl
      ? { svg: longQr, url: onlineUrl, label: P.openOnline }
      : null;
  // Tickets of the sights in this trip, once each. Through /i, not straight to the seller: paper outlives the offer,
  // and an expired one lands on /ig instead of a dead coupon.
  const ticketStops = [...new Map(itinerary.days.flatMap((d, i) => d.stops.map((x) => ({ place: x.place, day: i + 1, offer: placeTicket(x.place.tags) })))
    .filter((x) => x.offer).reverse().map((x) => [x.place.id, x])).values()].reverse().map(({ place: p, day, offer }) => {
    const url = `${SITE.url}/i/${p.id}?de=pdf`;
    return { id: p.id, name: p.name, day, coupon: offer?.coupon ?? null, url, svg: qrTick ? qrSvg(url) : null };
  });
  const ticketCoupon = ticketStops.find((x) => x.coupon)?.coupon;
  const brief = tripBrief(trip, itinerary, { edited });
  // A generic reason ("Perto da sua hospedagem…", "Mirante para ver o sol se pôr") is printed once, not on every day.
  const seenWhy = new Set<string>();
  return (
    <div className={s.printOnly} aria-hidden>
      <header className={s.pCover}>
        <div className={s.pBrand}>
          <Logo className={s.pLogo} />
          <span>{today && P.madeOn(today)}</span>
        </div>
        <p className={s.pOverline}>{version.title}</p>
        <h1 className={s.pTitle}>
          {t.itinerary.title(destinationName, trip.dias)}
        </h1>
        <div className={s.pFacts}>
          <div>
            <span>{P.dates}</span>
            <strong>
              {first && last ? rangeOfDates(first.date, last.date, t, T) : "—"}
            </strong>
          </div>
          <div>
            <span>{P.who}</span>
            <strong>
              {t.common.people(people)}
              {trip.criancas.length ? P.kids(trip.criancas.length) : ""}
              {trip.mobilidade ? P.wheelchair : ""}
            </strong>
          </div>
          <div>
            <span>{itinerary.ownLodging || sleepsHome ? P.lodging : P.base}</span>
            <strong>
              {sleepsHome
                ? `${t.itinerary.sleepHome} · ${t.itinerary.mealsLevel(categoryLabel(version.category, lang))}`
                : (itinerary.ownLodging?.name ?? `${version.baseName} · ${categoryLabel(version.category, lang)}`)}
            </strong>
          </div>
          <div>
            <span>{P.cost}</span>
            <strong>{rangeLabel(totalRange)}</strong>
            <em>
              {rangeLabel(perPersonRange)} {t.common.perPerson}
            </em>
          </div>
        </div>
        {/* Cover (PDF review, 07/12/2026): why here and now, what each ask became, the days at a glance and the way
            back to the app, so the first page alone (the one forwarded on WhatsApp) tells the whole trip. */}
        <div className={s.pBrief}>
          <section>
            {brief.why.length > 0 && (
              <>
                <h2>{P.yourTrip}</h2>
                {brief.why.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </>
            )}
            {brief.asks.length > 0 && (
              <>
                <h2>{P.youAsked}</h2>
                <ul className={s.pAsks}>
                  {brief.asks.map((a) => (
                    <li
                      key={a.text}
                      className={a.ok ? undefined : s.pAskMissing}
                    >
                      {a.ok ? "✓" : "✗"} {a.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h2>{P.dayByDay}</h2>
            <ol className={s.pDayList}>
              {itinerary.days.map((d) => (
                <li key={d.number}>
                  <strong>{t.itinerary.day(d.number)}</strong> · {d.weekday},{" "}
                  {dateLabel(d.date, t, T)} · {d.title}
                </li>
              ))}
            </ol>
          </section>
          {coverQr && (
            <div className={s.pCoverQr}>
              {/* Our own SVG from uqr (no user text inside), so injecting it is safe. */}
              <span
                className={s.pQrCode}
                dangerouslySetInnerHTML={{ __html: coverQr.svg }}
              />
              <a href={coverQr.url}>{coverQr.label}</a>
            </div>
          )}
        </div>
        <section className={s.pBefore}>
          <h2>{t.itinerary.beforeYouGo}</h2>
          {[
            ...itinerary.warnings,
            ...(itinerary.seasonNote ? [itinerary.seasonNote] : []),
            ...itinerary.notices.map((n) => n.text),
          ].map((w) => (
            <p key={w} className={s.pWarn}>
              <strong>!</strong> {w}
            </p>
          ))}
          <ul className={s.pCheck}>
            {checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
        <div className={s.pInfo}>
          <section>
            <h2>{version.arrival.label}</h2>
            {doorToDoor > 0 && (
              <p>~{t.common.doorToDoor(minutesLabel(doorToDoor))}</p>
            )}
            {itinerary.arrivalLegs.length > 0 && (
              <ol>
                {itinerary.arrivalLegs.map((leg) => (
                  <li key={leg.label}>
                    {leg.label} <span>~{minutesLabel(leg.minutes)}</span>
                  </li>
                ))}
              </ol>
            )}
            {arrivalPlan && <p>{arrivalPlan}.</p>}
            {arrivalText && <p>{arrivalText}</p>}
          </section>
          <section>
            {pCombo ? (
              pCombo.legs.map((leg) => (
                <Fragment key={leg.destino}>
                  <h2>
                    {t.itinerary.whereToStayIn(leg.name, leg.version.baseName)}
                  </h2>
                  <p>{leg.version.pitch}.</p>
                  <p>
                    {priceText(lodgingPrice(leg.version.category, lang, people), T)}
                  </p>
                </Fragment>
              ))
            ) : (
              <>
                <h2>
                  {itinerary.ownLodging
                    ? P.whereYouStay
                    : sleepsHome
                      ? t.itinerary.sleepHome
                      : t.itinerary.whereToStay(version.baseName)}
                </h2>
                <p>
                  {itinerary.ownLodging
                    ? P.bookedAt(itinerary.ownLodging.name)
                    : sleepsHome
                      ? t.itinerary.sleepHomeText
                      : `${version.pitch}.`}
                </p>
                {!itinerary.ownLodging && !sleepsHome && (
                  <p>{priceText(lodgingPrice(version.category, lang, people), T)}</p>
                )}
              </>
            )}
          </section>
          <section>
            <h2>{P.climate}</h2>
            {climate ? (
              <p>
                {P.climateLine(
                  Math.round(climate.temp_min_c),
                  Math.round(climate.temp_max_c),
                  Math.round(climate.rainy_days),
                  climate.sea_temp_c !== null
                    ? Math.round(climate.sea_temp_c)
                    : null,
                )}
              </p>
            ) : (
              <p>{t.itinerary.noClimate}</p>
            )}
            {itinerary.windNote && <p>{itinerary.windNote}</p>}
          </section>
        </div>
        <p className={s.pNote}>{P.note}</p>
      </header>

      {itinerary.days.map((day, dayIndex) => {
        const color = DAY_COLORS[dayIndex % DAY_COLORS.length]!;
        const rows = [
          ...day.stops.map((stop) => ({
            order: day.slots.indexOf(stop.slot),
            stop,
          })),
          ...day.free.map((slot) => ({
            order: day.slots.indexOf(slot),
            free: slot,
          })),
        ].sort((a, b) => a.order - b.order);
        // Leave-home time on day 1 and the month's rain are already on the cover (PDF review, 07/12/2026: said twice).
        const meta = [
          detailed && day.leaveAt && !(dayIndex === 0 && arrivalPlan)
            ? (sleepsHome ? t.itinerary.leaveHomeAt : t.itinerary.leaveLodging)(day.leaveAt)
            : null,
          day.idea ? [T.tips.freeAfternoon(day.idea.name, day.idea.kind, day.idea.km), day.idea.note].filter(Boolean).join(". ") : null,
          ...day.tips,
        ].filter((x): x is string => Boolean(x));
        return (
          <section
            key={day.number}
            className={s.pDay}
            style={{ ["--day" as string]: color }}
          >
            <div className={s.pDayHead}>
              <span className={s.pDayNum}>{t.itinerary.day(day.number)}</span>
              <div>
                <h2>{day.title}</h2>
                <p>
                  {day.weekday}, {dateLabel(day.date, t, T)} ·{" "}
                  {regionLabel(day.region, dayIndex)}
                </p>
              </div>
              {dayUrls[dayIndex] && (
                // The day's route: a link (PDF viewers that keep links) and a small QR code (paper, and iPhone PDFs,
                // whose print engine drops links), beside the title instead of a block of its own (PDF review, 07/12/2026).
                <a className={s.pDayRoute} href={dayUrls[dayIndex]!}>
                  {dayQrs[dayIndex] && (
                    <span
                      className={s.pDayQr}
                      dangerouslySetInnerHTML={{ __html: dayQrs[dayIndex]! }}
                    />
                  )}
                  {P.dayRoute}
                </a>
              )}
            </div>
            {meta.length > 0 && <p className={s.pMeta}>{meta.join(" · ")}</p>}
            {pCombo && dayIndex === pCombo.movingDay && (
              <p className={s.pMeta}>
                {t.itinerary.transferTitle(
                  pCombo.transfer.fromCity,
                  pCombo.transfer.toCity,
                )}
                :{" "}
                {t.itinerary.transferLine(
                  pCombo.transfer.leaveAt,
                  minutesLabel(pCombo.transfer.minutes),
                  pCombo.transfer.km,
                  pCombo.transfer.to,
                )}
                {pCombo.transfer.byCar ? "" : ` ${t.itinerary.transferBus}`}
                {pCombo.transfer.lunchOnRoad &&
                  ` ${t.itinerary.transferLunch}`}
              </p>
            )}
            <table className={s.pTable}>
              <tbody>
                {rows.map((row) =>
                  "stop" in row && row.stop ? (
                    <tr key={row.stop.place.id}>
                      <td className={s.pTime}>
                        <strong>
                          {detailed && row.stop.start
                            ? row.stop.start
                            : T.slot[row.stop.slot]}
                        </strong>
                        {detailed && row.stop.end && (
                          <span>{t.stop.until(row.stop.end)}</span>
                        )}
                      </td>
                      <td>
                        <span className={s.pKind}>
                          {detailed ? `${T.slot[row.stop.slot]} · ` : ""}
                          {kindLabelOf(row.stop.place, lang)}
                          {row.stop.highlight ? ` · ${t.stop.highlight}` : ""}
                          {row.stop.travel
                            ? P.travel(row.stop.travel.minutes)
                            : ""}
                        </span>
                        <strong className={s.pPlace}>
                          {row.stop.place.name}{" "}
                          <a className={s.pMap} href={mapsUrl(row.stop.place)}>
                            {P.map}
                          </a>
                        </strong>
                        {row.stop.why
                          .filter((w) => !seenWhy.has(w) && seenWhy.add(w))
                          .slice(0, 2)
                          .map((w) => (
                            <span key={w} className={s.pWhy}>
                              {w}
                            </span>
                          ))}
                        {row.stop.hoursNote && (
                          <span
                            className={
                              row.stop.closedAtStart ? s.pWarnText : s.pWhy
                            }
                          >
                            {row.stop.hoursNote}
                          </span>
                        )}
                        {row.stop.notes.map((n) => (
                          <span key={n} className={s.pWarnText}>
                            {n}
                          </span>
                        ))}
                      </td>
                      <td className={s.pPrice}>
                        {priceText(
                          placePrice(row.stop.place, version.category, lang),
                          T,
                        )}
                      </td>
                    </tr>
                  ) : "free" in row && row.free ? (
                    <tr key={`free-${row.free}`}>
                      <td className={s.pTime}>
                        <strong>{T.slot[row.free]}</strong>
                      </td>
                      <td colSpan={2} className={s.pWhy}>
                        {t.itinerary.freeTime}
                      </td>
                    </tr>
                  ) : null,
                )}
              </tbody>
            </table>
            {!day.stops.length && !day.free.length && (
              <p className={s.pMeta}>{dayIndex === itinerary.days.length - 1 && itinerary.departure ? t.itinerary.leavingDay : t.itinerary.restDay}</p>
            )}
            {day.rainPlan && (
              <p className={s.pRain}>
                <strong>{P.ifRain}</strong> {day.rainPlan.name} ·{" "}
                {own(P.covered(regionLabel(day.rainPlan.region ?? day.region, dayIndex, day.rainPlan.id), day.rainFarKm))}
              </p>
            )}
            {dayIndex === itinerary.days.length - 1 && itinerary.departure && (
              <p className={s.pRain}>
                <strong>{P.goingHome}</strong>{" "}
                {itinerary.travel.back
                  ? `${t.itinerary.backPeriod(itinerary.travel.back.leave)}${itinerary.travel.back.reason ? ` ${itinerary.travel.back.reason}.` : ""}`
                  : itinerary.departure.assumed
                  ? P.assumed(
                      itinerary.departure.leaveAt,
                      vehicle(version.arrival.mode),
                      itinerary.departure.rideFrom,
                    )
                  : P.leave(
                      itinerary.departure.leaveAt,
                      vehicle(version.arrival.mode),
                      trip.parte ?? "",
                    )}{" "}
                {itinerary.departure.legs
                  .map((l) => `${l.label} (~${minutesLabel(l.minutes)})`)
                  .join(" → ")}
              </p>
            )}
          </section>
        );
      })}

      <section className={s.pBlock}>
        <h2>{P.budget(trip.orcamento ? fmt(trip.orcamento) : null)}</h2>
        <table className={s.pBudget}>
          <tbody>
            {costs.lines.map((l) => (
              <tr key={l.key}>
                <td>
                  {l.label} <span>· {lineDetail(l, costs.unpriced, t.itinerary)}</span>
                </td>
                <td>{lineValue(l, costs.unpriced, t.itinerary)}</td>
              </tr>
            ))}
            <tr>
              <td>{t.itinerary.reserve}</td>
              <td>R$ {fmt(costs.reserve)}</td>
            </tr>
            <tr className={s.pTotal}>
              <td>{P.totalEstimate}</td>
              <td>{rangeLabel(totalRange)}</td>
            </tr>
          </tbody>
        </table>
        {costs.gap !== null && (
          <p className={costs.gap > 0 ? s.pWarn : s.pMeta}>
            {costs.gap > 0
              ? P.over(fmt(costs.gap))
              : fitText(costs, trip.orcamento, t.itinerary)}
          </p>
        )}
      </section>

      {ticketStops.length > 0 && (
        <section className={s.pBlock}>
          <h2>{P.tickets}</h2>
          <p className={s.pMeta}>
            {P.ticketsScan} {ticketCoupon && <>{P.ticketsCoupon} <strong>{ticketCoupon}</strong>. </>}
            {P.ticketsPartner}
          </p>
          <ul className={s.pTickets}>
            {ticketStops.map((x) => (
              <li key={x.id}>
                {x.svg && <span className={s.pQrCode} dangerouslySetInnerHTML={{ __html: x.svg }} />}
                <span>
                  <strong>{x.name}</strong>
                  <a href={x.url}>{t.stop.day(x.day)} · {P.ticketBuy}</a>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className={s.pFooter}>
        {coverQr ? (
          <div className={s.pQr}>
            <span
              className={s.pQrCode}
              dangerouslySetInnerHTML={{ __html: coverQr.svg }}
            />
            <p>
              {P.qrLine}
              <a href={coverQr.url}>{coverQr.label}</a>
            </p>
          </div>
        ) : (
          onlineUrl && (
            <p>
              {P.updated}
              <a href={onlineUrl}>{P.openOnline}</a>
            </p>
          )
        )}
        <p>
          {t.feedback.pdfLine}
          <a href={feedbackUrl}>{feedbackLabel}</a>
        </p>
        <p>
          {P.makeYours}
          <a href={`${SITE.url}${lang === "es" ? "/es" : "/"}?via=pdf`}>
            roteirosc.com.br
          </a>
          {P.instagram}
          <a href={INSTAGRAM.url}>{INSTAGRAM.handle}</a>
        </p>
        <p>{P.credits}</p>
      </footer>
    </div>
  );
}, samePrint);

/**
 * The hidden PDF layout is only drawn again when the trip changes (30/12/2026): every menu, tour step or
 * "Personalizar" tap redrew it with a QR code per day, the slowest part of the tap on a slow phone. `regionLabel` is a
 * new function each time, but it only reads the itinerary's cities; the language comes from the context.
 */
function samePrint(
  a: Readonly<PrintViewProps>,
  b: Readonly<PrintViewProps>,
): boolean {
  return (Object.keys(b) as (keyof PrintViewProps)[]).every((k) => {
    if (k === "regionLabel" || Object.is(a[k], b[k])) return true;
    if (k === "trip" || k === "itinerary" || k === "version") return false;
    return JSON.stringify(a[k]) === JSON.stringify(b[k]);
  });
}

/** Screen-reader hint for links that open in a new tab. */
function NewTab() {
  const { t } = useI18n();
  return <span className={s.srOnly}>{t.common.newTab}</span>;
}

function lodgingFacts(p: Candidate, I: UiText["itinerary"]): string[] {
  const facts: string[] = [];
  if (p.tags.stars) facts.push(I.stars(p.tags.stars));
  if (p.tags.rooms) facts.push(I.rooms(p.tags.rooms));
  // Owner picks (23/12/2026): how many it sleeps is information, not only the filter that hides it from bigger parties.
  if (p.tags.capacity) facts.push(I.capacity(p.tags.capacity));
  if (p.tags["roteirosc:owner"]) facts.push(I.ownerSource);
  if (p.tags.internet_access && p.tags.internet_access !== "no")
    facts.push("Wi-Fi");
  return facts;
}

function StopView({
  editable,
  ring,
  stop,
  detailed,
  category,
  swapHref,
  onSwap,
  onNoSwap,
  freeHref,
  freeNote,
  ideaHref,
  ideaNote,
  moves,
  photo,
  city,
  destino,
  pin,
  tour = false,
}: {
  editable: boolean;
  /** The stop the first-visit tour points at (RoteiroTour): marks it, its "Trocar" and its "⋯". */
  tour?: boolean;
  stop: Stop;
  detailed: boolean;
  category: Category;
  swapHref: string | null;
  /** The frozen "Trocar" list of this stop (swap-ring.ts). */
  ring: string[];
  onSwap: () => void;
  /** Tapped "Trocar" with no other option: a note (not an error) in the toast. */
  onNoSwap: () => void;
  freeHref: string;
  freeNote: string;
  ideaHref: string;
  ideaNote: string;
  moves: Move[];
  photo: Photo | null;
  city: string;
  destino: string;
  /** Same number and color as the stop's pin on the trip map, so the list and the map read together. */
  pin: { number: number; color: string };
}) {
  const { place } = stop;
  const { lang, t, T } = useI18n();
  const X = t.stop;
  const { opening, tap } = useTicketTap("roteiro");
  const site = websiteOf(place);
  const ticketed = placeTicket(place.tags);
  const ticket: BookingLink | null = ticketed
    ? { id: ticketed.seller, label: ticketed.label, url: ticketed.url, affiliate: true }
    : ticketLink(place.tags["roteirosc:book"]);
  /** Restaurants, bars and attractions: "Avaliações" (Google Maps) is the place page; the others get "Google Maps". */
  const hasReviews =
    place.kind === "restaurant" ||
    place.kind === "bar" ||
    place.kind === "attraction";
  const kindGuide = useContext(GuidesContext)[destino]?.byKind[place.kind];
  const position = Math.max(1, ring.indexOf(place.id) + 1);
  const optionLabel = X.option(position, Math.max(ring.length, position));
  const image = photo;
  // Inline sources ("segundo o OSM") read badly on screen; they are listed in /creditos.
  const [mainWhy, ...moreWhy] = stop.why.map(stripSource);
  const price = placePrice(place, category, lang);
  const priceNote = price.kind === "range" && price.source ? T.price.source(price.source) : null;
  const [confirmSwap, setConfirmSwap] = useState(false);
  const swapButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  // Opening hours: a warning (closed, or "back before dark" on a trail) stays visible; plain hours go in "Por que aqui?".
  const warnHours =
    Boolean(stop.hoursNote) && (stop.closedAtStart || place.kind === "trail");
  // "Confira o horário" is no reason to open a panel: it only joins a real one (tech lead, 13/12/2026).
  const quietHours = Boolean(stop.hoursNote) && !warnHours && (moreWhy.length > 0 || Boolean(place.tags.opening_hours));
  // One warning on the card (tech lead, 13/12/2026): closed at that time first, then the engine's order (what can
  // spoil the visit first); the others go inside "Por que aqui?", which says how many there are.
  const hoursWarning = warnHours ? [{ text: stop.hoursNote, icon: "clock" as const, strong: stop.closedAtStart }] : [];
  const placeWarnings = stop.notes.map((text) => ({ text, icon: "alert" as const, strong: false }));
  const [warning, ...moreWarnings] = stop.closedAtStart ? [...hoursWarning, ...placeWarnings] : [...placeWarnings, ...hoursWarning];
  const warningLine = (w: NonNullable<typeof warning>) => (
    <li key={w.text} className={`${s.alertLine} ${w.strong ? s.warnText : w.icon === "alert" ? s.noteText : ""}`}>
      <Icon name={w.icon} size={14} />
      {w.text}
    </li>
  );
  const tourMark = (name: string) => (tour ? { "data-tour": name } : {});
  return (
    <div className={s.stop} {...tourMark("stop")} data-qa-card>
      <div className={s.stopTime}>
        {detailed ? (
          <>
            <strong>{stop.start}</strong>
            <span>{X.until(stop.end)}</span>
          </>
        ) : (
          <strong className={s.stopPeriod}>{T.slot[stop.slot]}</strong>
        )}
      </div>
      <div className={s.stopRail}>
        <span
          className={s.stopDot}
          data-qa-dot
          style={{ background: pin.color }}
          role="img"
          aria-label={t.map.pinShort(pin.number)}
        >
          {pin.number}
        </span>
      </div>
      <div className={s.stopBody}>
        <span className={s.stopKind}>
          {/* Each part stays whole; when they wrap, the "·" of the part that starts a line is hidden. */}
          <span className={s.kindText}>
            {detailed && <span>{T.slot[stop.slot]}</span>}
            <span>{isStroll(place) ? t.add.stroll : kindLabelOf(place, lang)}</span>
          </span>
          {stop.requested && (
            <span className={s.requestedBadge}>
              <span aria-hidden>♥</span> {X.requested}
            </span>
          )}
          {stop.highlight && (
            <span className={s.highlightBadge} title={stop.highlight} data-qa-highlight>
              <Icon name="sparkles" size={12} /> {X.highlight}
            </span>
          )}
          {place.tags["roteirosc:owner"] && (
            <span className={s.ownerBadge} title={X.ownerInfoLong(ownerDate(place.tags["roteirosc:owner"]))}>
              <Icon name="check" size={12} /> {X.ownerInfo}
            </span>
          )}
        </span>
        <span className={s.stopName}>{place.name}</span>
        {/* Always visible: one reason (the "why", our rule of thumb) and anything the traveler must not miss. */}
        <ul className={s.reasons}>
          {mainWhy && <li>{mainWhy}</li>}
          {warning && warningLine(warning)}
        </ul>
        <div className={s.priceLine}>
          <Price tag={price} />
          <a
            className={`${s.routeLink} ${s.noPrint}`}
            href={directionsUrl(stop.from, place.geo)}
            {...EXT}
          >
            <Icon name="navigation" size={14} />
            {X.route}
            <NewTab />
          </a>
          {ticket && (
            <OfferLink link={ticket} kind="passeio" className={`${s.routeLink} ${s.noPrint}`} text={opening === place.id ? () => X.ticketOpening : X.ticket} star
              onTap={ticketed ? () => {
                const first = tap(place.id, ticketed.seller);
                if (first) journey("ingresso", { d: place.name });
                return first;
              } : undefined} />
          )}
          {ticket && ticketed && (
            <span className={`${s.small} ${s.muted} ${s.noPrint}`} style={{ flexBasis: "100%" }}>
              {X.ticketAd(ticketed.coupon)}
            </span>
          )}
        </div>
        {(moreWhy.length > 0 || image || quietHours || priceNote || moreWarnings.length > 0) && (
          <details className={s.stopMore}>
            <summary>
              {moreWhy.length > 0 || moreWarnings.length > 0 ? X.whyHere : quietHours ? X.hoursOnly : image ? X.photo : X.priceOnly}
              {moreWarnings.length > 0 && ` ${X.moreWarnings(moreWarnings.length)}`}
            </summary>
            {moreWarnings.length > 0 && <ul className={s.reasons}>{moreWarnings.map(warningLine)}</ul>}
            {(moreWhy.length > 0 || quietHours) && (
              // One running paragraph (09/12/2026, tech lead: a line per short reason wasted the phone's width).
              <p className={s.reasonsText}>
                {joinSentences([...moreWhy, ...(quietHours && stop.hoursNote ? [stop.hoursNote] : [])])}
              </p>
            )}
            {priceNote && <p className={s.reasonsText}>{priceNote}</p>}
            {image && (
              <figure className={s.photoFigure}>
                <img
                  className={s.photo}
                  src={photoSrc(image, 800)}
                  srcSet={photoSrcSet(image)}
                  sizes="(min-width: 1280px) 520px, (min-width: 760px) 640px, 100vw"
                  width={image.width}
                  height={image.height}
                  alt={`${place.name}, ${city}`}
                  loading="lazy"
                  decoding="async"
                />
                {/* Credit one tap away (CC licenses accept it); printed in full, since paper has no tap. */}
                <details className={s.photoInfo} name="credito-foto">
                  <summary aria-label={`${X.photoCredit}: ${place.name}`}>
                    i
                  </summary>
                  <span>
                    {X.photoBy(image.author)}{" "}
                    <a href={image.page_url} {...EXT}>
                      {image.source === "unsplash" ? "Unsplash" : image.license}
                      <NewTab />
                    </a>
                  </span>
                </details>
                <figcaption className={`${s.credit} ${s.printOnly}`}>
                  {X.photoBy(image.author)} {image.license}
                </figcaption>
              </figure>
            )}
          </details>
        )}
        {confirmSwap && swapHref && (
          <div
            id={`confirmar-${stop.slot}-${place.id}`}
            className={`${s.confirmSwap} ${s.noPrint}`}
            role="group"
            aria-label={X.confirmSwap}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setConfirmSwap(false);
                swapButton.current?.focus();
              }
            }}
          >
            <span>{X.confirmSwap}</span>
            <StateLink
              className={s.chip}
              href={swapHref}
              onTap={onSwap}
            >
              {X.confirmYes}
            </StateLink>
            {/* The safe choice gets the focus. */}
            <button
              ref={keepButton}
              type="button"
              className={`${s.chip} ${s.chipGhost}`}
              onClick={() => {
                setConfirmSwap(false);
                swapButton.current?.focus();
              }}
            >
              {X.confirmNo}
            </button>
          </div>
        )}
        <div className={`${s.stopActions} ${s.noPrint}`}>
          {!editable ? null : swapHref && stop.requested ? (
            // A request: the same button opens a confirmation on the page (no dialog); swapping drops it from "Não quero perder".
            <button
              ref={swapButton}
              type="button"
              className={s.iconAction}
              {...tourMark("swap")}
              aria-expanded={confirmSwap}
              aria-controls={`confirmar-${stop.slot}-${place.id}`}
              onClick={() => {
                setConfirmSwap((open) => !open);
                requestAnimationFrame(() => keepButton.current?.focus());
              }}
              aria-label={X.swapAria(place.name, optionLabel)}
              title={X.swapTitle(optionLabel)}
            >
              <Icon name="shuffle" size={18} />
            </button>
          ) : swapHref ? (
            <StateLink
              className={s.iconAction}
              {...tourMark("swap")}
              href={swapHref}
              onTap={onSwap}
              aria-label={X.swapAria(place.name, optionLabel)}
              title={X.swapTitle(optionLabel)}
            >
              <Icon name="shuffle" size={18} />
            </StateLink>
          ) : (
            // Always enabled (tech lead, 05/12/2026): with nothing to swap, a friendly note instead of a dead button.
            <button
              type="button"
              className={s.iconAction}
              {...tourMark("swap")}
              onClick={onNoSwap}
              aria-label={X.swapAria(place.name, optionLabel)}
              title={X.swapTitle(optionLabel)}
            >
              <Icon name="shuffle" size={18} />
            </button>
          )}
          <StopMenu
            tour={tour}
            placeName={place.name}
            buttonLabel={editable ? t.common.edit : X.more}
            description={
              stop.description ? stripSource(stop.description) : null
            }
            links={
              <>
                {hasReviews && (
                  <a href={reviewsUrl(place, city)} {...EXT}>
                    <Icon name="star" size={18} />
                    <span>{X.reviews}</span>
                    <NewTab />
                  </a>
                )}
                {site && (
                  <a href={site} {...EXT_NOFOLLOW}>
                    <Icon name="globe" size={18} />
                    <span>{X.site}</span>
                    <NewTab />
                  </a>
                )}
                {/* "Avaliações" already opens the place on Google Maps: one link, not two (04/12/2026). */}
                {!hasReviews && (
                  <a href={mapsUrl(place)} {...EXT}>
                    <Icon name="map" size={18} />
                    <span>{X.googleMaps}</span>
                    <NewTab />
                  </a>
                )}
                <a href={wazeUrl(place.geo)} {...EXT}>
                  <Icon name="navigation" size={18} />
                  <span>{X.waze}</span>
                  <NewTab />
                </a>
                {kindGuide && (
                  <a href={kindGuide.href} target="_blank" rel="noopener">
                    <Icon name="bookOpen" size={18} />
                    <span>{kindGuide.label}</span>
                    <NewTab />
                  </a>
                )}
              </>
            }
            edit={
              editable
                ? { freeHref, freeNote, ideaHref, ideaNote, moves }
                : null
            }
            swap={
              swapHref && !stop.requested ? { href: swapHref, onSwap } : null
            }
            report={(kind) => reportPlace(destino, place.id, kind)}
          />
        </div>
      </div>
    </div>
  );
}

type ReportKind = "closed" | "hours" | "location" | "wrong";
type Move = {
  day: number;
  slot: string;
  swapWith: string | null;
  note: string;
  href: string;
};

/**
 * The stop's "Editar" menu (06/12/2026, redesign approved by the tech lead): one menu with panels that slide
 * inside it instead of submenus opening below the list. Phone (< 720 px): a bottom sheet (modal <dialog>:
 * backdrop, focus kept inside, Esc). Wider: a dropdown next to the button (non-modal <dialog>, closes on Esc
 * and on a click outside). Panels: main (see and go / change in the itinerary / report), "Mover" (targets
 * grouped by day) and "Avisar um problema" (4 reasons, anonymous; then a thank-you that offers the swap when
 * the place is closed). Focus returns to the button on close.
 */
function StopMenu({
  tour = false,
  placeName,
  buttonLabel,
  description,
  links,
  edit,
  swap,
  report,
}: {
  /** The tour's stop: the tour opens this menu (TOUR_MENU_EVENT) as a plain dropdown that stays put. */
  tour?: boolean;
  placeName: string;
  buttonLabel: string;
  description: string | null;
  links: ReactNode;
  edit: {
    freeHref: string;
    freeNote: string;
    ideaHref: string;
    ideaNote: string;
    moves: Move[];
  } | null;
  swap: { href: string; onSwap: () => void } | null;
  report: (kind: ReportKind) => void;
}) {
  const { t } = useI18n();
  const X = t.stop;
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  /** Opened by the tour: not modal (the tour's overlay and balloon stay above it) and not closed by scrolling. */
  const [byTour, setByTour] = useState(false);
  const [panel, setPanel] = useState<"main" | "move" | "report">("main");
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [sent, setSent] = useState<ReportKind | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useRef(`menu-${Math.random().toString(36).slice(2, 9)}`).current;

  const close = useCallback((restoreFocus = true) => {
    const d = dialog.current;
    if (d?.open) d.close();
    setOpen(false);
    setByTour(false);
    setPanel("main");
    setKind(null);
    setSent(null);
    if (restoreFocus) button.current?.focus();
  }, []);

  useEffect(() => {
    const d = dialog.current;
    if (!open || !d || d.open) return;
    // Both are modal: the top layer, above every card, sticky bar and map (tech lead, 06/12/2026). The dropdown
    // is placed next to the button (below it, or above when there is no room), right edges aligned.
    if (byTour) {
      d.show();
      place();
      return;
    }
    d.showModal();
    if (!sheet) place();
    d.querySelector<HTMLElement>("a, button:not([disabled]), input")?.focus();
  }, [open, sheet]); // eslint-disable-line react-hooks/exhaustive-deps

  // The tour's "Editar" step opens and closes this menu.
  useEffect(() => {
    if (!tour) return;
    const onTour = (e: Event) => {
      if ((e as CustomEvent<boolean>).detail) {
        setSheet(false);
        setByTour(true);
        setOpen(true);
      } else {
        // The tour capped its height above the owl (RoteiroTour measure): a normal open starts from the CSS again.
        dialog.current?.style.removeProperty("max-height");
        close(false);
      }
    };
    window.addEventListener(TOUR_MENU_EVENT, onTour);
    return () => window.removeEventListener(TOUR_MENU_EVENT, onTour);
  }, [tour, close]);

  // Dropdown: the page scrolling or resizing under it closes it (it would float away from its button).
  useEffect(() => {
    if (!open || sheet || byTour) return;
    const away = () => close(false);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, { passive: true });
    return () => {
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", away);
    };
  }, [open, sheet, byTour, close]);

  // A new panel: focus its first control, so keyboard and screen readers land in it (not while the tour shows it).
  useEffect(() => {
    if (!open || byTour) return;
    requestAnimationFrame(() =>
      dialog.current
        ?.querySelector<HTMLElement>(
          "[data-panel] a, [data-panel] button:not([disabled]), [data-panel] input",
        )
        ?.focus(),
    );
  }, [panel, sent, open]);

  /** Dropdown position from the button, kept inside the window. */
  const place = () => {
    const d = dialog.current;
    const b = button.current?.getBoundingClientRect();
    if (!d || !b) return;
    d.style.maxHeight = "";
    const w = d.offsetWidth;
    const h = d.offsetHeight;
    const left = Math.max(8, Math.min(b.right - w, window.innerWidth - w - 8));
    const below = b.bottom + 6;
    const roomBelow = window.innerHeight - 8 - below;
    const roomAbove = b.top - 6 - 8;
    // Never over its own button: on the side with more room, shorter (it scrolls inside) when neither fits.
    const down = h <= roomBelow || (h > roomAbove && roomBelow >= roomAbove);
    const fit = Math.min(h, down ? roomBelow : roomAbove);
    if (fit < h) d.style.maxHeight = `${fit}px`;
    d.style.left = `${left}px`;
    d.style.top = `${down ? below : b.top - 6 - fit}px`;
  };
  const toggle = () => {
    if (open) return close();
    setSheet(window.matchMedia("(max-width: 719px)").matches);
    setOpen(true);
  };
  /** An edit link: note the toast, close, and let the link change the itinerary. */
  const done = (note?: string) => () => {
    if (note) noteEdit(note);
    close(false);
  };
  const byDay = (edit?.moves ?? []).reduce<[number, Move[]][]>((acc, m) => {
    const last = acc[acc.length - 1];
    if (last && last[0] === m.day) last[1].push(m);
    else acc.push([m.day, [m]]);
    return acc;
  }, []);
  const header = (title: string, back: boolean) => (
    <div className={s.menuHead}>
      {back ? (
        <button
          type="button"
          className={s.menuIconBtn}
          onClick={() => (setPanel("main"), setSent(null), setKind(null))}
          aria-label={X.back}
        >
          <Icon name="chevronLeft" size={20} />
        </button>
      ) : null}
      <strong>{title}</strong>
      <button
        type="button"
        className={s.menuIconBtn}
        onClick={() => close()}
        aria-label={X.close}
      >
        <Icon name="x" size={20} />
      </button>
    </div>
  );

  return (
    <div className={s.more} {...(tour ? { "data-tour": "menu" } : {})}>
      <button
        ref={button}
        type="button"
        className={s.moreBtn}
        aria-label={X.moreAria(placeName)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
      >
        <Icon name="ellipsis" size={18} />
        {buttonLabel}
      </button>
      <dialog
        ref={dialog}
        id={id}
        className={`${s.stopMenu} ${sheet ? s.stopMenuSheet : s.stopMenuDrop}`}
        data-tour-menu={byTour || undefined}
        aria-label={placeName}
        onClose={() => open && close()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            close();
          }
        }}
        onClick={(e) => {
          // A click on the backdrop (outside the box) closes it.
          if (e.target === e.currentTarget) close();
        }}
      >
        {open && panel === "main" && (
          <div data-panel className={s.menuPanel} key="main">
            {header(placeName, false)}
            {description && <p className={s.moreDesc}>{description}</p>}
            <p className={s.menuGroup}>{X.groupGo}</p>
            <div className={s.menuList}>{links}</div>
            {edit && (
              <>
                <p className={s.menuGroup}>{X.groupEdit}</p>
                <div className={s.menuList}>
                  {edit.moves.length > 0 && (
                    <button type="button" onClick={() => setPanel("move")}>
                      <Icon name="calendar" size={18} />
                      <span>{X.moveTo}</span>
                      <Icon
                        name="chevronRight"
                        size={18}
                        className={s.menuChevron}
                      />
                    </button>
                  )}
                  <StateLink href={edit.freeHref} onTap={done(edit.freeNote)}>
                    <Icon name="hourglass" size={18} />
                    <span>{X.leaveFree}</span>
                  </StateLink>
                  <StateLink href={edit.ideaHref} onTap={done(edit.ideaNote)}>
                    <Icon name="bookmark" size={18} />
                    <span>{X.keepIdea}</span>
                  </StateLink>
                </div>
              </>
            )}
            <div className={`${s.menuList} ${s.menuFoot}`}>
              <button type="button" onClick={() => setPanel("report")}>
                <Icon name="alert" size={18} />
                <span>{X.reportTitle}</span>
                <Icon name="chevronRight" size={18} className={s.menuChevron} />
              </button>
            </div>
          </div>
        )}
        {open && panel === "move" && edit && (
          <div
            data-panel
            className={`${s.menuPanel} ${s.menuPanelIn}`}
            key="move"
          >
            {header(X.moveTitle(placeName), true)}
            {byDay.map(([day, moves]) => (
              <div key={day} role="group" aria-label={X.day(day)}>
                <p className={s.menuGroup}>{X.day(day)}</p>
                <div className={s.menuList}>
                  {moves.map((m) => (
                    <StateLink
                      key={m.href}
                      href={m.href}
                      onTap={done(m.note)}
                    >
                      <span className={s.menuMove}>
                        <b>{m.slot}</b>
                        <small>
                          {m.swapWith ? X.moveSwap(m.swapWith) : X.moveFree}
                        </small>
                      </span>
                    </StateLink>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {open && panel === "report" && (
          <div
            data-panel
            className={`${s.menuPanel} ${s.menuPanelIn}`}
            key={sent ? "sent" : "report"}
          >
            {header(sent ? X.reportTitle : X.reportQuestion, !sent)}
            {sent ? (
              <div className={s.menuDone} role="status">
                <p>
                  <Icon name="circleCheck" size={22} />
                  {X.reportThanks}
                </p>
                {swap && (sent === "closed" || sent === "hours") && (
                  <StateLink
                    className={s.btn}
                    href={swap.href}
                    onTap={() => (swap.onSwap(), close(false))}
                  >
                    <Icon name="shuffle" size={18} />
                    {X.reportSwap}
                  </StateLink>
                )}
                <button
                  type="button"
                  className={`${s.btn} ${s.btnGhost}`}
                  onClick={() => close()}
                >
                  {X.close}
                </button>
              </div>
            ) : (
              <form
                className={s.menuForm}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!kind) return;
                  report(kind);
                  setSent(kind);
                }}
              >
                <fieldset>
                  <legend className={s.srOnly}>{X.reportQuestion}</legend>
                  {(["closed", "hours", "location", "wrong"] as const).map(
                    (k) => (
                      <label key={k} className={s.menuRadio}>
                        <input
                          type="radio"
                          name={`${id}-motivo`}
                          value={k}
                          checked={kind === k}
                          onChange={() => setKind(k)}
                        />
                        <span>{X.reportKinds[k]}</span>
                      </label>
                    ),
                  )}
                </fieldset>
                <button type="submit" className={s.btn} disabled={!kind}>
                  {X.reportSend}
                </button>
                <p className={s.menuNote}>{X.reportPrivacy}</p>
              </form>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}

/**
 * Forecast (MET Norway + INMET alerts, via /api/tempo), only when the trip is within its 9-day
 * horizon (fetchForecast returns null otherwise). Until it answers, the page shows the historical
 * climate, which is always there.
 */
function useForecast(
  destino: string,
  at: { lat: number; lng: number },
  dates: string[],
): Forecast | null {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const key = `${destino}|${at.lat},${at.lng}|${dates.join(",")}`;
  useEffect(() => {
    let alive = true;
    fetchForecast(
      destino,
      at,
      dates,
      localToday(),
    ).then((f) => alive && setForecast(f));
    return () => {
      alive = false;
    };
    // `key` covers `destino`, `at` and `dates`, which are new arrays on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return forecast;
}

/**
 * "Ajustar o roteiro": the 6 questions the short quiz no longer asks (comida, horário, locomoção…).
 * Each tap rewrites the URL in place and the itinerary is computed again here, on the device.
 * A new preference starts from a fresh itinerary: manual swaps (fixo/pular) are dropped.
 */
/** The toolbar button that turns the itinerary over to its preferences (and back). */
function TuneToggle({
  trip,
  open,
  pendingChanges,
  onToggle,
  icon,
}: {
  trip: TripParams;
  open: boolean;
  /** Choices marked in the open card that the days do not show yet: the button says it applies them. */
  pendingChanges: boolean;
  onToggle: (tappedAt: number) => void;
  icon: ReactNode;
}) {
  const { t } = useI18n();
  const screens = tuneQuiz(trip.destino, trip.lang, {
    ...trip,
    includes: includeOptions(trip),
    cuisines: cuisineOptions(trip),
  });
  const answered = screens.filter((q) => {
    const v = trip[q.key];
    return Array.isArray(v) ? v.length > 0 : v !== "any";
  }).length;
  return (
    <button
      type="button"
      id="personalizar-botao"
      className={s.tuneToggle}
      aria-expanded={open}
      aria-controls="personalizar"
      aria-label={open ? (pendingChanges ? t.tune.apply : t.tune.done) : t.tune.aria(answered, screens.length)}
      onClick={(e) => onToggle(e.timeStamp)}
    >
      {icon}
      {open ? (pendingChanges ? t.tune.apply : t.tune.done) : t.tune.label}
      {!open && answered > 0 && <span className={s.tuneCount}>{answered}</span>}
      {/* While nothing in this card is answered: a new itinerary, or after "Desfazer" (tech lead, 08/12/2026). */}
      {!open && answered === 0 && <span className={s.tuneDot} aria-hidden />}
    </button>
  );
}

/**
 * "Quanto gastar" in Personalizar (interview, 07/12/2026): change the budget without going back to the form. The
 * verdict is live and honest: this itinerary's total (the one on screen, same version) against the typed value.
 * No button of its own (13/12/2026): a typed value left without "Aplicar" was lost on "Ver roteiro". It joins the draft
 * when the typing stops, and `flush` hands over a value typed right before the card turns.
 */
const BUDGET_STEP = 500;
const BUDGET_IDLE_MS = 400;
type BudgetFlush = { current: (() => string | null) | null };
function BudgetTune({
  trip,
  total,
  freeFirst,
  hrefFor,
  hrefTrip,
  flush,
}: {
  trip: TripParams;
  total: number;
  /** The href of a value still waiting to join the draft, or null. */
  flush: BudgetFlush;
  /** "Priorizar programas grátis" applies to this trip (tuneQuiz `gratis`): it lives here, always in the same place. */
  freeFirst: boolean;
  hrefFor: (value: number | undefined) => string;
  /** The same itinerary with other answers (the "Para baratear" shortcuts). */
  hrefTrip: (patch: Partial<TripParams>) => string;
}) {
  const { t } = useI18n();
  const B = t.tune.budget;
  const replace = useContext(ReplaceContext);
  const [draft, setDraft] = useState<number | null>(trip.orcamento ?? null);
  /** Typed and not in the draft yet: a late answer from the draft must not overwrite it. */
  const waiting = useRef(false);
  const edit = (value: number | null) => {
    waiting.current = true;
    setDraft(value);
  };
  useEffect(() => {
    if (!waiting.current) setDraft(trip.orcamento ?? null);
  }, [trip.orcamento]);
  const valid = draft !== null && draft >= 100 && draft <= 1_000_000;
  const start = () => Math.ceil(total / BUDGET_STEP) * BUDGET_STEP;
  const step = (delta: number) =>
    edit(Math.min(1_000_000, Math.max(BUDGET_STEP, (draft ?? start()) + delta)));
  // From the range's top, like the Orçamento block (budgetFit): "cabe" only when even the dear end fits.
  const fit = valid ? budgetFit(total, draft) : null;
  // It fits: nothing to say (tech lead, 08/12/2026); the line only speaks when the itinerary costs more.
  const verdict = !fit
    ? null
    : fit.kind === "fits"
      ? { cls: s.muted, text: "" }
      : fit.kind === "maybe"
        ? { cls: s.warnText, text: B.tight(fmt(fit.overTop)) }
        : fit.gap <= (draft ?? 0) * 0.15
          ? { cls: s.warnText, text: B.tight(fmt(fit.gap)) }
          : { cls: s.warnText, text: B.over(fmt(fit.gap)) };
  const dirty =
    (draft ?? undefined) !== trip.orcamento && (valid || draft === null);
  const join = useEffectEvent(() => {
    waiting.current = false;
    if (dirty) replace(hrefFor(draft ?? undefined));
  });
  useEffect(() => {
    if (!waiting.current) return;
    const timer = setTimeout(() => join(), BUDGET_IDLE_MS);
    return () => clearTimeout(timer);
  }, [draft]);
  useEffect(() => {
    flush.current = () => (dirty ? hrefFor(draft ?? undefined) : null);
    return () => {
      flush.current = null;
    };
  });
  const showCheaper = fit !== null && fit.kind !== "fits" && !dirty;
  const lowerCategory =
    trip.categoria !== "any" && trip.categoria !== "unknown"
      ? CATEGORIES[CATEGORIES.indexOf(trip.categoria) - 1]
      : undefined;
  const cheaper = [
    ...(trip.dias > 2
      ? [{ label: B.fewerDays, href: hrefTrip({ dias: trip.dias - 1 }) }]
      : []),
    ...(lowerCategory
      ? [
          {
            label: B.cheaperCategory(textOf(trip.lang).category[lowerCategory]),
            href: hrefTrip({ categoria: lowerCategory }),
          },
        ]
      : []),
  ];
  return (
    <div className={`${s.tuneGroup} ${s.budgetTune}`}>
      <label htmlFor="personalizar-orcamento" className={s.tuneQuestion}>
        {B.label}
      </label>
      <div className={s.budgetRow}>
        <button
          type="button"
          className={s.stepBtn}
          aria-label={B.minus}
          onClick={() => step(-BUDGET_STEP)}
          disabled={draft !== null && draft <= BUDGET_STEP}
        >
          −
        </button>
        <div className={s.moneyField}>
          <span aria-hidden>R$</span>
          <input
            id="personalizar-orcamento"
            className={s.input}
            inputMode="numeric"
            autoComplete="off"
            placeholder={B.placeholder}
            value={draft === null ? "" : fmt(draft)}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 7);
              edit(digits ? Number(digits) : null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") join();
            }}
          />
        </div>
        <button
          type="button"
          className={s.stepBtn}
          aria-label={B.plus}
          onClick={() => step(BUDGET_STEP)}
        >
          +
        </button>
      </div>
      <p
        className={`${s.small} ${verdict ? verdict.cls : s.muted}`}
        role="status"
        style={{ margin: 0 }}
      >
        {verdict?.text && verdict.cls === s.warnText && (
          <Icon name="alert" size={14} />
        )}{" "}
        {verdict
          ? verdict.text
          : draft !== null && !valid
            ? B.min
            : B.none(fmt(total))}
        {trip.orcamento !== undefined && (
          <>
            {verdict?.text !== "" && " · "}
            <button
              type="button"
              className={s.linkBtn}
              onClick={() => {
                waiting.current = false;
                setDraft(null);
                replace(hrefFor(undefined));
              }}
            >
              {B.clear}
            </button>
          </>
        )}
      </p>
      {/* Over the budget (applied, not a draft being typed): the ways to make this same trip cheaper. */}
      {(freeFirst || (showCheaper && cheaper.length > 0)) && (
        <div className={s.budgetCheaper} role="group" aria-label={B.cheaper}>
          <span className={s.small}>{B.cheaper}</span>
          {/* A switch that stays where it was tapped (tech lead, 13/12/2026: it vanished and showed up far below). */}
          {freeFirst && (
            <StateLink
              className={s.chip}
              role="button"
              aria-pressed={trip.gratis === "free"}
              href={hrefTrip({ gratis: trip.gratis === "free" ? "any" : "free" })}
            >
              <span aria-hidden>🆓</span> {B.freeFirst}
            </StateLink>
          )}
          {showCheaper &&
            cheaper.map((c) => (
              <StateLink key={c.label} className={s.chip} href={c.href}>
                {c.label}
              </StateLink>
            ))}
        </div>
      )}
    </div>
  );
}

/** The back of the card: each preference in its own block, chips with room to breathe. */
function TuneFace({
  trip,
  total,
  extra,
  changed,
  swapped,
  onDone,
  budgetFlush,
  icon,
}: {
  trip: TripParams;
  total: number;
  extra: Record<string, string | undefined>;
  /** Something was marked that the days do not show yet (applied on "Ver roteiro"). */
  changed: boolean;
  swapped: boolean;
  onDone: () => void;
  budgetFlush: BudgetFlush;
  icon: ReactNode;
}) {
  const { t, path } = useI18n();
  const screens = tuneQuiz(trip.destino, trip.lang, {
    ...trip,
    includes: includeOptions(trip),
    cuisines: cuisineOptions(trip),
  });
  const ofBlock = (keys: readonly string[] | null) =>
    byTunePriority(
      screens.filter((q) =>
        keys ? keys.includes(q.key) : !["gratis", "inclui", "ida", "volta"].includes(q.key),
      ),
      trip,
    );
  const first = (b: { screens: QuizScreen[] }) =>
    b.screens[0] ? tunePriority(b.screens[0].key, trip) : 0;
  const sections = [
    { id: "taste", title: t.tune.sections.taste, screens: ofBlock(null) },
    {
      id: "travel",
      title: t.tune.sections.travel,
      note: trip.chega || trip.parte ? t.tune.ticketTimes : t.tune.travelNote,
      screens: ofBlock(["ida", "volta"]),
    },
    { id: "include", title: t.tune.sections.include, screens: ofBlock(["inclui"]) },
  ].sort((a, b) => first(b) - first(a));
  const hrefFor = (key: keyof TripParams, next: unknown) =>
    `${path("/roteiro")}?${tripQuery({ ...trip, [key]: next } as TripParams, extra)}`;
  return (
    <section
      id="personalizar"
      className={`${s.card} ${s.tuneFace} ${s.noPrint}`}
      aria-labelledby="personalizar-titulo"
    >
      <header className={s.tuneHead}>
        <span className={s.tuneIcon}>{icon}</span>
        <div>
          <h2 id="personalizar-titulo" className={s.h3} tabIndex={-1}>
            {t.tune.title}
          </h2>
          <p className={`${s.small} ${s.muted}`}>{t.tune.intro}</p>
        </div>
      </header>
      {swapped && (
        <p className={`${s.small} ${s.warnText} ${s.tuneWarn}`}>
          {t.tune.resetWarning}
        </p>
      )}
      <section className={s.tuneSection} aria-labelledby="tune-h-budget">
        <h3 id="tune-h-budget" className={s.tuneSectionTitle}>
          {t.tune.sections.budget}
        </h3>
        <BudgetTune
          trip={trip}
          total={total}
          freeFirst={screens.some((q) => q.key === "gratis")}
          hrefFor={(v) => hrefFor("orcamento", v)}
          flush={budgetFlush}
          hrefTrip={(patch) =>
            `${path("/roteiro")}?${tripQuery({ ...trip, ...patch }, extra)}`
          }
        />
      </section>
      {/* Most useful first for this traveler (tunePriority); the budget stays on top for everyone. */}
      {sections.map((b) => (
        <TuneBlock key={b.id} {...b} trip={trip} hrefFor={hrefFor} />
      ))}
      <footer className={s.tuneFoot}>
        <p className={`${s.small} ${s.muted}`} role="status">
          {changed ? t.tune.updated : ""}
        </p>
        <button type="button" className={s.btn} onClick={onDone}>
          {changed ? t.tune.apply : t.tune.done}
        </button>
      </footer>
    </section>
  );
}

/** One titled block of Personalizar chips ("Ritmo e gosto", "Incluir"); nothing when it has no question. */
function TuneBlock({
  id,
  title,
  note,
  screens,
  trip,
  hrefFor,
}: {
  id: string;
  title: string;
  note?: string;
  screens: QuizScreen[];
  trip: TripParams;
  hrefFor: (key: keyof TripParams, next: unknown) => string;
}) {
  const { t } = useI18n();
  const [avoidOpen, setAvoidOpen] = useState(false);
  /** The link that opened the list is gone: the focus goes to the list's title. */
  const justOpened = useRef(false);
  if (!screens.length) return null;
  return (
    <section className={s.tuneSection} aria-labelledby={`tune-h-${id}`}>
      <h3 id={`tune-h-${id}`} className={s.tuneSectionTitle} tabIndex={-1}>
        {title}
      </h3>
      {note && <p className={`${s.small} ${s.muted}`}>{note}</p>}
      <div className={s.tuneGroups}>
        {screens.map((q) => {
          // What to skip lives in the food box (tech lead, 13/12/2026: alone, "preferem evitar" did not say it was about
          // food). One tap away (ux-critic, 10/12/2026): few need it; open when something is already set.
          if (q.key === "semcozinha") return null;
          const avoid =
            q.key === "cozinha"
              ? screens.find((x) => x.key === "semcozinha")
              : undefined;
          return (
            <div
              key={q.key}
              className={`${s.tuneGroup} ${avoid ? s.tuneGroupWide : ""}`}
              role="group"
              aria-labelledby={`tune-${q.key}`}
            >
              <span id={`tune-${q.key}`} className={s.tuneQuestion}>
                {q.title}
              </span>
              {q.subtitle && (
                <span className={`${s.small} ${s.muted}`}>{q.subtitle}</span>
              )}
              <TuneChips q={q} trip={trip} hrefFor={hrefFor} />
              {avoid &&
                (trip.semcozinha.length || avoidOpen ? (
                  <div className={s.tuneAvoid} role="group" aria-labelledby="tune-semcozinha">
                    <span id="tune-semcozinha" className={s.tuneQuestion} tabIndex={-1} ref={(el) => { if (justOpened.current) el?.focus(); justOpened.current = false; }}>
                      {avoid.title}
                    </span>
                    {avoid.subtitle && (
                      <span className={`${s.small} ${s.muted}`}>{avoid.subtitle}</span>
                    )}
                    <TuneChips q={avoid} trip={trip} hrefFor={hrefFor} />
                  </div>
                ) : (
                  <button
                    type="button"
                    className={`${s.linkBtn} ${s.tapTarget}`}
                    onClick={() => {
                      justOpened.current = true;
                      setAvoidOpen(true);
                    }}
                  >
                    {t.tune.avoidToggle}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The options of one Personalizar question: each tap writes the draft (StateLink). */
function TuneChips({
  q,
  trip,
  hrefFor,
}: {
  q: QuizScreen;
  trip: TripParams;
  hrefFor: (key: keyof TripParams, next: unknown) => string;
}) {
  const value = trip[q.key];
  const list = Array.isArray(value) ? (value as string[]) : null;
  return (
    <div className={s.tuneChips}>
      {q.options.map((o) => {
        const on = list ? list.includes(o.value) : value === o.value;
        const next = list
          ? toggleOption(q, list, o.value)
          : on
            ? "any"
            : o.value;
        return (
          <StateLink
            key={o.value}
            className={s.chip}
            role="button"
            aria-pressed={on}
            href={hrefFor(q.key, next)}
          >
            <span aria-hidden>{o.emoji}</span> {o.label}
          </StateLink>
        );
      })}
    </div>
  );
}

type OfferKind = "hospedagem" | "voo" | "onibus" | "carro" | "esim" | "seguro" | "passeio";

/**
 * "Reservar": filled-in searches in a fixed order, only the ones withPartners lets through, on a
 * warm band that draws the eye (tech lead, 04/12/2026); no badge per button: the disclosure is the "Reserve
 * pelos links do Roteiro SC" line in "Antes de ir". Partner links keep rel="sponsored". Never in the PDF.
 */
const OFFER_ICON: Record<OfferKind, IconName> = {
  passeio: "ticket",
  hospedagem: "house",
  voo: "plane",
  onibus: "bus",
  carro: "car",
  esim: "globe",
  seguro: "shield",
};

/** A small true label on each booking band (ux-critic, 04/12/2026): the moment or what the link already carries. */
function Offers({
  title,
  hint,
  links,
  kind,
}: {
  title: string;
  hint?: string;
  links: BookingLink[];
  kind: Exclude<OfferKind, "passeio">;
}) {
  const { t } = useI18n();
  return (
    <div className={`${s.stackSm} ${s.offerBand} ${s.noPrint}`}>
      <span className={s.offerTag}>{t.offers.tag[kind]}</span>
      <span className={`${s.label} ${s.offerTitle}`}>
        <Icon name={OFFER_ICON[kind]} size={18} />
        {title}
      </span>
      {hint && <span className={`${s.small} ${s.muted}`}>{hint}</span>}
      <div className={s.offerRow}>
        {links.map((l, i) => (
          <OfferLink
            key={l.url}
            link={l}
            kind={kind}
            className={s.offerBtn}
            text={l.route ? () => t.offers.ticket(i + 1, links.length, l.route!) : undefined}
            star
          />
        ))}
      </div>
    </div>
  );
}

/**
 * `star`: reservation buttons mark a partner link with ★ (tech lead, 05/12/2026); the plain "Reservar no X" links
 * in "Antes de ir" do not.
 */
function OfferLink({
  link: l,
  kind,
  className,
  text,
  star,
  where,
  onTap,
}: {
  link: BookingLink;
  kind: OfferKind;
  className: string | undefined;
  text?: ((label: string) => string) | undefined;
  star?: boolean;
  where?: "lista";
  /** False: a repeated tap, already counted. */
  onTap?: (() => boolean) | undefined;
}) {
  const { t } = useI18n();
  const partner = star && l.affiliate;
  return (
    <a
      className={className}
      href={l.url}
      target="_blank"
      rel={
        l.affiliate
          ? "sponsored nofollow noopener"
          : "nofollow noopener noreferrer"
      }
      onClick={() => {
        if (onTap?.() === false) return;
        track(
          "reserva",
          new URLSearchParams(window.location.search).get("destino") ??
            undefined,
          undefined,
          `${kind}-${l.id}${l.affiliate ? "" : "-sem"}${where ? `-${where}` : ""}`,
        );
      }}
    >
      {partner && (
        <span
          className={s.offerStar}
          aria-hidden="true"
          title={t.offers.partner}
        >
          ★
        </span>
      )}
      {text ? text(l.label) : l.label}
      {partner && <span className={s.srOnly}> ({t.offers.partner})</span>}
      <Icon name="externalLink" size={14} />
      <NewTab />
    </a>
  );
}

/**
 * One day trip offered at the top of the Resumo, only after the itinerary is ready (decided 02/12/2026 with
 * product, travel and UX: one line, no fixed block above the days). "Pôr no roteiro" re-plans with the place
 * as a request (a whole middle day); "Agora não" hides it on this device for this destination.
 */
function DayTripCard({
  offer,
  destino,
  addHref,
}: {
  offer: ReturnType<typeof dayTripOffer>;
  destino: string;
  addHref: (place: string) => string;
}) {
  const { t } = useI18n();
  const D = t.itinerary.dayTrip;
  if (!offer) return null;
  const h = Math.floor(offer.driveMinutes / 60);
  const m = offer.driveMinutes % 60;
  const drive = h ? `${h}h${m ? String(m).padStart(2, "0") : ""}` : `${m} min`;
  return (
    <OneOffer
      id="bate-volta-titulo"
      storageKey={`planejai:bv:${destino}:${offer.place}`}
      title={D.title(offer.name)}
      lines={[D.body(offer.town, drive), offer.tip]}
      addLabel={D.addAria(offer.name)}
      href={addHref(offer.place)}
    />
  );
}

/** A paid program that fits this trip (13/12/2026), in the same card; never together with a day trip (tourOffer). */
function TourCard({
  offer,
  destino,
  addHref,
}: {
  offer: ReturnType<typeof tourOffer>;
  destino: string;
  addHref: (kind: NonNullable<ReturnType<typeof tourOffer>>["kind"]) => string;
}) {
  const { t } = useI18n();
  if (!offer) return null;
  const P = t.itinerary.tourOffer;
  return (
    <OneOffer
      id="passeio-titulo"
      storageKey={`planejai:passeio:${destino}:${offer.id}`}
      title={P.title(offer.name)}
      lines={[offer.wholeDay ? P.wholeDay : P.body[offer.kind]]}
      addLabel={t.itinerary.dayTrip.addAria(offer.name)}
      href={addHref(offer.kind)}
    />
  );
}

/** The card of an offer: what it is, "Pôr no roteiro" (re-plans) and "Agora não" (hidden on this device). */
function OneOffer({
  id,
  storageKey: key,
  title,
  lines,
  addLabel,
  href,
}: {
  id: string;
  storageKey: string;
  title: string;
  lines: string[];
  addLabel: string;
  href: string;
}) {
  const { t } = useI18n();
  const D = t.itinerary.dayTrip;
  const replace = useContext(ReplaceContext);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try {
      setHidden(localStorage.getItem(key) === "no");
    } catch {
      setHidden(false);
    }
  }, [key]);
  if (hidden) return null;
  return (
    <section className={s.dayTripCard} aria-labelledby={id}>
      <strong id={id}>{title}</strong>
      {lines.map((line) => (
        <p key={line} className={`${s.small} ${s.muted}`}>{line}</p>
      ))}
      <div className={s.dayTripActions}>
        <button type="button" className={s.btn} aria-label={addLabel} onClick={() => replace(href)}>
          {D.add}
        </button>
        <button
          type="button"
          className={s.linkBtn}
          onClick={() => {
            try {
              localStorage.setItem(key, "no");
            } catch {}
            setHidden(true);
          }}
        >
          {D.later}
        </button>
      </div>
    </section>
  );
}
