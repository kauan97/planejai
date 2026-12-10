"use client";

import { useId, useState, type ReactNode } from "react";
import { readBookingEmail } from "@/prototype/booking-email";
import type { TripParams } from "@/prototype/params";
import { useI18n } from "@/i18n/context";
import { savePendingBooking, type PendingBooking } from "../_ui/booking-store";
import { HotelSearch } from "./HotelSearch";
import s from "../prototipo.module.css";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * "Já tenho passagem ou hospedagem", in the form: closed by default (most people have not booked yet),
 * one tap opens it. Ticket mode and times go in the URL like the rest of the trip (`chegada`, `chega`,
 * `parte`), so the first itinerary already uses the right transport; the hotel name and the flight/bus
 * numbers wait in this tab and the itinerary's "Já tenho reserva" applies them (MyBookings).
 */
export function BookedChip({ trip, update, icons }: { trip: TripParams; update: (patch: Partial<TripParams>) => void; icons: { ticket: ReactNode } }) {
  const { t } = useI18n();
  const L = t.planner.booked;
  const B = t.bookings;
  const id = useId();
  const [open, setOpen] = useState(Boolean(trip.chega || trip.parte));
  const [pending, setPending] = useState<PendingBooking>({ lodging: null, arrivalNumber: null, departureNumber: null });
  const [mail, setMail] = useState("");
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const ticket = trip.chegada === "flight" || trip.chegada === "bus";

  const keep = (patch: Partial<PendingBooking>) => {
    const next = { ...pending, ...patch };
    setPending(next);
    savePendingBooking(next);
  };

  const readMail = () => {
    const r = readBookingEmail(mail);
    setMail(""); // the e-mail itself is never kept
    if (r.kind === "unknown") return setNote({ text: B.unknownMail, error: true });
    const found: string[] = [];
    const patch: Partial<TripParams> = {};
    const there = r.segments[0];
    const back = r.segments.length > 1 ? r.segments[r.segments.length - 1] : undefined;
    if (r.kind === "flight" || r.kind === "bus") patch.chegada = r.kind;
    if (there?.arrives) [(patch.chega = there.arrives), found.push(B.arrivesAt(there.arrives, there.number))];
    if (back?.departs) [(patch.parte = back.departs), found.push(B.leavesAt(back.departs, back.number))];
    if (r.lodging?.name) found.push(r.lodging.name);
    update(patch);
    keep({ lodging: r.lodging?.name ?? pending.lodging, arrivalNumber: there?.number ?? pending.arrivalNumber, departureNumber: back?.number ?? pending.departureNumber });
    setNote(found.length ? { text: L.understood(found.join(", ")), error: false } : { text: B.noTimes, error: true });
  };

  if (!open)
    return (
      <button type="button" className={`${s.bookedToggle} ${s.tapTarget}`} onClick={() => setOpen(true)} aria-expanded={false} aria-controls={`${id}-panel`}>
        {icons.ticket}
        {L.toggle}
      </button>
    );

  return (
    <section id={`${id}-panel`} className={`${s.card} ${s.stack}`} aria-labelledby={`${id}-title`}>
      <div className={s.between}>
        <strong id={`${id}-title`} className={s.row} style={{ gap: 8, flexWrap: "nowrap" }}>
          {icons.ticket} {L.title}
        </strong>
        <button
          type="button"
          className={`${s.linkBtn} ${s.small} ${s.tapTarget} ${s.nowrap}`}
          onClick={() => {
            setOpen(false);
            setNote(null);
            setMail("");
            setPending({ lodging: null, arrivalNumber: null, departureNumber: null });
            savePendingBooking({ lodging: null, arrivalNumber: null, departureNumber: null });
            update({ chega: undefined, parte: undefined, hosp: undefined });
          }}
        >
          {L.none}
        </button>
      </div>
      <span className={`${s.small} ${s.muted}`}>{L.hint}</span>

      <details className={s.details}>
        <summary>{B.pasteMail}</summary>
        <div className={s.stackSm} style={{ paddingBottom: 8 }}>
          <textarea className={`${s.input} ${s.tellInput}`} rows={4} value={mail} onChange={(e) => setMail(e.target.value)} placeholder={B.mailPlaceholder} aria-label={B.mailAria} />
          <button type="button" className={`${s.btnSoft} ${s.tapTarget}`} onClick={readMail} disabled={!mail.trim()}>
            {B.readMail}
          </button>
          <span className={`${s.tiny} ${s.muted}`}>{B.mailPrivacy}</span>
        </div>
      </details>
      {note && (
        <p className={`${s.small} ${note.error ? s.warnText : ""}`} role="status" style={{ margin: 0 }}>
          {note.text}
        </p>
      )}

      <span className={s.label}>{B.hotel}</span>
      <HotelSearch
        destino={trip.destino}
        picked={trip.hosp ?? null}
        typed={pending.lodging ?? ""}
        onPick={(hotelId, name) => {
          keep({ lodging: name });
          update({ hosp: hotelId });
        }}
        onType={(name) => keep({ lodging: name || null })}
      />

      <span className={s.label}>{L.ticket}</span>
      <div className={s.chips} role="group" aria-label={L.ticket}>
        {(["flight", "bus", "own_car"] as const).map((m) => (
          <button key={m} type="button" className={s.chip} aria-pressed={trip.chegada === m} onClick={() => update({ chegada: trip.chegada === m ? "any" : m })}>
            {t.planner.arrivalOptions[m]}
          </button>
        ))}
      </div>
      {ticket && (
        <>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>{B.goingArrives(B.ticket[trip.chegada] ?? "")}</legend>
            <label className={s.stackSm}>
              <span className={s.small}>{B.arrivalTime}</span>
              <input className={s.input} type="time" value={trip.chega ?? ""} onChange={(e) => update({ chega: TIME.test(e.target.value) ? e.target.value : undefined })} />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>{B.number}</span>
              <input className={s.input} value={pending.arrivalNumber ?? ""} onChange={(e) => keep({ arrivalNumber: e.target.value || null })} placeholder={trip.chegada === "flight" ? "AD 4567" : ""} autoCapitalize="characters" autoComplete="off" />
            </label>
          </fieldset>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>{B.returnLeaves(B.ticket[trip.chegada] ?? "")}</legend>
            <label className={s.stackSm}>
              <span className={s.small}>{B.departureTime}</span>
              <input className={s.input} type="time" value={trip.parte ?? ""} onChange={(e) => update({ parte: TIME.test(e.target.value) ? e.target.value : undefined })} />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>{B.number}</span>
              <input className={s.input} value={pending.departureNumber ?? ""} onChange={(e) => keep({ departureNumber: e.target.value || null })} autoCapitalize="characters" autoComplete="off" />
            </label>
          </fieldset>
        </>
      )}
      <span className={`${s.tiny} ${s.muted}`}>{L.privacy}</span>
    </section>
  );
}
