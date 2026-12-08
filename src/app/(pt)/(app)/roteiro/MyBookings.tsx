"use client";

import {
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { readBookingEmail } from "@/prototype/booking-email";
import { normalizeName } from "@/prototype/origins";
import {
  getTrip,
  saveTrip,
  updateTrip,
  type MyBooking,
  type TripFacts,
} from "@/prototype/saved-trips";
import s from "../prototipo.module.css";
import { ReplaceContext } from "./replace";
import { takePendingBooking } from "../_ui/booking-store";
import { useI18n } from "@/i18n/context";

export type LodgingOption = { id: string; name: string; area: string };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMPTY: MyBooking = { lodging: null, arrival: null, departure: null };

/**
 * "Já tenho reserva": the hotel and the tickets the traveler already has. The hotel, when it is on our
 * map, becomes the base of the itinerary (`hosp`), and the times fit day 1 and the last day (`chega`,
 * `parte`). Personal details (flight numbers, the hotel as typed) stay with the trip saved on this
 * device, never in the shared link. A pasted confirmation e-mail is read by rules here and not kept.
 */
export function MyBookings({
  savedId,
  facts,
  defaultName,
  lodgings,
  onOpen,
  current,
  mode,
  icons,
}: {
  savedId: string | null;
  facts: TripFacts;
  defaultName: string;
  lodgings: LodgingOption[];
  /** Editing fetches the search-only lodging (Overture), so more hotels show up. */
  onOpen: () => void;
  current: { hosp: string | null; chega: string | null; parte: string | null };
  mode: "flight" | "bus" | "own_car" | "local";
  icons: { ticket: ReactNode; mail: ReactNode };
}) {
  const replace = useContext(ReplaceContext);
  const { t } = useI18n();
  const B = t.bookings;
  const id = useId();
  const [booking, setBooking] = useState<MyBooking>(EMPTY);
  const [editing, setEditing] = useState(false);
  const [hotel, setHotel] = useState("");
  const [hotelId, setHotelId] = useState<string | null>(null);
  const [arrive, setArrive] = useState("");
  const [arriveNo, setArriveNo] = useState("");
  const [leave, setLeave] = useState("");
  const [leaveNo, setLeaveNo] = useState("");
  const [mail, setMail] = useState("");
  const [mailNote, setMailNote] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = savedId ? getTrip(savedId)?.booking : undefined;
    const b = saved ?? EMPTY;
    setBooking(b);
    setHotel(
      b.lodging?.name ??
        lodgings.find((l) => l.id === current.hosp)?.name ??
        "",
    );
    setHotelId(b.lodging?.placeId ?? current.hosp);
    setArrive(b.arrival?.time ?? current.chega ?? "");
    setArriveNo(b.arrival?.number ?? "");
    setLeave(b.departure?.time ?? current.parte ?? "");
    setLeaveNo(b.departure?.number ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedId]);

  // What the form's "Já tenho passagem ou hospedagem" left for us (hotel as typed, ticket numbers): applied once.
  // The typed hotel is matched against every lodging we know, the search-only ones (Overture) included: they
  // load on demand, so an unmatched name waits for them (at most a few seconds) before giving up and keeping
  // the name only. A matched hotel becomes the base and the whole itinerary is re-planned from it.
  const pending = useRef<ReturnType<typeof takePendingBooking>>(null);
  const settle = (
    p: NonNullable<ReturnType<typeof takePendingBooking>>,
    final: boolean,
  ) => {
    const match = p.lodging
      ? (lodgings.find(
          (l) => normalizeName(l.name) === normalizeName(p.lodging!),
        ) ??
        lodgings.find((l) =>
          normalizeName(p.lodging!).includes(normalizeName(l.name)),
        ))
      : undefined;
    if (p.lodging && !match && !final) return false;
    pending.current = null;
    setHotel(match?.name ?? p.lodging ?? "");
    setHotelId(match?.id ?? null);
    applyBooking({
      lodging: p.lodging
        ? { name: match?.name ?? p.lodging, placeId: match?.id ?? null }
        : null,
      arrival:
        current.chega || p.arrivalNumber
          ? { time: current.chega, number: p.arrivalNumber }
          : null,
      departure:
        current.parte || p.departureNumber
          ? { time: current.parte, number: p.departureNumber }
          : null,
    });
    return true;
  };
  useEffect(() => {
    const p = takePendingBooking();
    if (!p) return;
    if (settle(p, false)) return;
    pending.current = p;
    onOpen(); // fetch the search-only lodging, then the effect below tries again
    const timer = setTimeout(
      () => pending.current && settle(pending.current, true),
      6000,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (pending.current) settle(pending.current, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lodgings]);

  const ticket = B.ticket[mode] ?? null;
  const suggestions =
    hotel.trim().length >= 2 && !hotelId
      ? lodgings
          .filter((l) => normalizeName(l.name).includes(normalizeName(hotel)))
          .slice(0, 5)
      : [];

  const readMail = () => {
    const r = readBookingEmail(mail);
    if (r.kind === "unknown")
      return setMailNote({ text: B.unknownMail, error: true });
    const found: string[] = [];
    if (r.lodging?.name) {
      const match =
        lodgings.find(
          (l) => normalizeName(l.name) === normalizeName(r.lodging!.name!),
        ) ??
        lodgings.find((l) =>
          normalizeName(r.lodging!.name!).includes(normalizeName(l.name)),
        );
      setHotel(match?.name ?? r.lodging.name);
      setHotelId(match?.id ?? null);
      found.push(match ? B.onMap(match.name) : B.offMap(r.lodging.name));
    }
    const there = r.segments[0];
    const back =
      r.segments.length > 1 ? r.segments[r.segments.length - 1] : undefined;
    if (there?.arrives)
      [
        setArrive(there.arrives),
        found.push(B.arrivesAt(there.arrives, there.number ?? null)),
      ];
    if (there?.number) setArriveNo(there.number);
    if (back?.departs)
      [
        setLeave(back.departs),
        found.push(B.leavesAt(back.departs, back.number ?? null)),
      ];
    if (back?.number) setLeaveNo(back.number);
    setMail(""); // the e-mail itself is never kept
    setMailNote(
      found.length
        ? { text: B.understood(found.join(", ")), error: false }
        : { text: B.noTimes, error: true },
    );
    requestAnimationFrame(() => firstField.current?.focus());
  };

  const apply = () =>
    applyBooking({
      lodging: hotel.trim() ? { name: hotel.trim(), placeId: hotelId } : null,
      arrival:
        arrive || arriveNo
          ? {
              time: TIME.test(arrive) ? arrive : null,
              number: arriveNo.trim() || null,
            }
          : null,
      departure:
        leave || leaveNo
          ? {
              time: TIME.test(leave) ? leave : null,
              number: leaveNo.trim() || null,
            }
          : null,
    });

  const applyBooking = (next: MyBooking) => {
    // The trip is saved on this device so the personal details have a home (and stay out of the URL).
    const url = new URL(window.location.href);
    let tripId = savedId && getTrip(savedId) ? savedId : null;
    if (!tripId)
      tripId = saveTrip({ ...facts, booking: next }, defaultName)?.id ?? null;
    else updateTrip(tripId, { booking: next });
    if (tripId) url.searchParams.set("salva", tripId);
    const set = (key: string, value: string | null) =>
      value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
    set("hosp", next.lodging?.placeId ?? null);
    set("chega", next.arrival?.time ?? null);
    set("parte", next.departure?.time ?? null);
    // A ticket fixes how the traveler arrives: keep that mode even if the budget or the versions change.
    if (
      (next.arrival?.time || next.departure?.time) &&
      (mode === "flight" || mode === "bus")
    )
      url.searchParams.set("chegada", mode);
    url.searchParams.delete("fixo"); // a new base or new times make a fresh itinerary
    setBooking(next);
    setEditing(false);
    setMailNote(null);
    const parts = [
      next.lodging?.placeId ? B.fromHotel(next.lodging.name) : null,
      next.arrival?.time ? B.arrival(next.arrival.time) : null,
      next.departure?.time ? B.departure(next.departure.time) : null,
    ].filter(Boolean);
    setApplied(B.applied(parts.join(", ")));
    replace(`${url.pathname}${url.search}`);
    requestAnimationFrame(() => status.current?.focus());
  };

  const clear = () => {
    if (savedId) updateTrip(savedId, { booking: EMPTY });
    const url = new URL(window.location.href);
    ["hosp", "chega", "parte", "fixo"].forEach((k) =>
      url.searchParams.delete(k),
    ); // back to the suggested base: re-plan
    setBooking(EMPTY);
    setHotel("");
    setHotelId(null);
    setArrive("");
    setArriveNo("");
    setLeave("");
    setLeaveNo("");
    replace(`${url.pathname}${url.search}`);
  };

  const has =
    booking.lodging ||
    booking.arrival ||
    booking.departure ||
    current.hosp ||
    current.chega ||
    current.parte;
  if (!editing)
    return (
      <div className={`${s.card} ${s.stackSm} ${s.noPrint}`}>
        <div className={s.between}>
          <strong className={s.row} style={{ gap: 8 }}>
            {icons.ticket} {B.title}
          </strong>
          <button
            type="button"
            className={`${s.linkBtn} ${s.small} ${s.tapTarget}`}
            onClick={() => {
              setEditing(true);
              onOpen();
            }}
          >
            {has ? t.common.edit : B.inform}
          </button>
        </div>
        {applied && (
          <p
            ref={status}
            tabIndex={-1}
            role="status"
            className={`${s.small} ${s.savedBadge}`}
            style={{ margin: 0 }}
          >
            {applied}
          </p>
        )}
        {has ? (
          <ul className={s.bookedList}>
            {(booking.lodging || current.hosp) && (
              <li>
                {B.lodging}
                <strong>
                  {booking.lodging?.name ??
                    lodgings.find((l) => l.id === current.hosp)?.name}
                </strong>
                {current.hosp ? B.startsHere : B.offMapNote}
              </li>
            )}
            {(booking.arrival?.time || current.chega) && (
              <li>
                {B.arrivalAt}
                <strong>{booking.arrival?.time ?? current.chega}</strong>
                {booking.arrival?.number ? ` · ${booking.arrival.number}` : ""}
                {B.afterArrival}
              </li>
            )}
            {(booking.departure?.time || current.parte) && (
              <li>
                {B.departureAt}
                <strong>{booking.departure?.time ?? current.parte}</strong>
                {booking.departure?.number
                  ? ` · ${booking.departure.number}`
                  : ""}
                {B.beforeDeparture}
              </li>
            )}
            <li>
              <button
                type="button"
                className={`${s.linkBtn} ${s.small}`}
                onClick={clear}
              >
                {B.remove}
              </button>
            </li>
          </ul>
        ) : (
          <span className={`${s.small} ${s.muted}`}>{B.pitch(ticket)}</span>
        )}
      </div>
    );

  return (
    <form
      className={`${s.card} ${s.stack} ${s.noPrint}`}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <strong className={s.row} style={{ gap: 8 }}>
        {icons.ticket} {B.title}
      </strong>
      <details className={s.details}>
        <summary className={s.row} style={{ gap: 8 }}>
          {icons.mail} {B.pasteMail}
        </summary>
        <div className={s.stackSm} style={{ paddingBottom: 8 }}>
          <textarea
            className={`${s.input} ${s.tellInput}`}
            rows={4}
            value={mail}
            onChange={(e) => setMail(e.target.value)}
            placeholder={B.mailPlaceholder}
            aria-label={B.mailAria}
          />
          <button
            type="button"
            className={`${s.btnSoft} ${s.tapTarget}`}
            onClick={readMail}
            disabled={!mail.trim()}
          >
            {B.readMail}
          </button>
          <span className={`${s.tiny} ${s.muted}`}>{B.mailPrivacy}</span>
        </div>
      </details>
      {mailNote && (
        <p
          className={`${s.small} ${mailNote.error ? s.warnText : ""}`}
          role="status"
          style={{ margin: 0 }}
        >
          {mailNote.text}
        </p>
      )}
      <label className={s.label} htmlFor={`${id}-hotel`}>
        {B.hotel}
      </label>
      <input
        ref={firstField}
        id={`${id}-hotel`}
        className={s.input}
        value={hotel}
        autoComplete="off"
        placeholder={B.hotelPlaceholder}
        onChange={(e) => {
          setHotel(e.target.value);
          setHotelId(null);
        }}
      />
      {suggestions.length > 0 && (
        <ul className={s.addResults} aria-label={B.hotel}>
          {suggestions.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className={`${s.addOption} ${s.addOptionBtn}`}
                onClick={() => {
                  setHotel(l.name);
                  setHotelId(l.id);
                }}
              >
                <span className={s.addOptionText}>
                  <strong>{l.name}</strong>
                  <span className={`${s.small} ${s.muted}`}>{l.area}</span>
                </span>
                <span className={s.addOptionPlus} aria-hidden="true">
                  +
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className={`${s.tiny} ${s.muted}`}>
        {hotelId ? B.hotelOnMap : hotel.trim() ? B.hotelOffMap : B.hotelPick}
      </span>
      {mode !== "local" && mode !== "own_car" && (
        <>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>{B.goingArrives(ticket ?? "")}</legend>
            <label className={s.stackSm}>
              <span className={s.small}>{B.arrivalTime}</span>
              <input
                className={s.input}
                type="time"
                value={arrive}
                onChange={(e) => setArrive(e.target.value)}
              />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>{B.number}</span>
              <input
                className={s.input}
                value={arriveNo}
                onChange={(e) => setArriveNo(e.target.value)}
                placeholder={mode === "flight" ? "AD 4567" : ""}
                autoCapitalize="characters"
                autoComplete="off"
                enterKeyHint="next"
              />
            </label>
          </fieldset>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>{B.returnLeaves(ticket ?? "")}</legend>
            <label className={s.stackSm}>
              <span className={s.small}>{B.departureTime}</span>
              <input
                className={s.input}
                type="time"
                value={leave}
                onChange={(e) => setLeave(e.target.value)}
              />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>{B.number}</span>
              <input
                className={s.input}
                value={leaveNo}
                onChange={(e) => setLeaveNo(e.target.value)}
                autoCapitalize="characters"
                autoComplete="off"
                enterKeyHint="done"
              />
            </label>
          </fieldset>
        </>
      )}
      <span className={`${s.tiny} ${s.muted}`}>{B.privacy}</span>
      <div className={s.row} style={{ gap: 12 }}>
        <button type="submit" className={s.btn}>
          {B.use}
        </button>
        <button
          type="button"
          className={`${s.linkBtn} ${s.tapTarget}`}
          onClick={() => {
            setEditing(false);
            setMail(""); // a pasted e-mail never outlives the form
            setMailNote(null);
          }}
        >
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
