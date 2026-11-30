"use client";

import { useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { readBookingEmail } from "@/prototype/booking-email";
import { normalizeName } from "@/prototype/origins";
import { getTrip, saveTrip, updateTrip, type MyBooking, type TripFacts } from "@/prototype/saved-trips";
import s from "../prototipo.module.css";
import { ReplaceContext } from "./replace";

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
  const [mailNote, setMailNote] = useState<{ text: string; error: boolean } | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = savedId ? getTrip(savedId)?.booking : undefined;
    const b = saved ?? EMPTY;
    setBooking(b);
    setHotel(b.lodging?.name ?? lodgings.find((l) => l.id === current.hosp)?.name ?? "");
    setHotelId(b.lodging?.placeId ?? current.hosp);
    setArrive(b.arrival?.time ?? current.chega ?? "");
    setArriveNo(b.arrival?.number ?? "");
    setLeave(b.departure?.time ?? current.parte ?? "");
    setLeaveNo(b.departure?.number ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedId]);

  const ticket = mode === "flight" ? "voo" : mode === "bus" ? "ônibus" : null;
  const suggestions =
    hotel.trim().length >= 2 && !hotelId
      ? lodgings.filter((l) => normalizeName(l.name).includes(normalizeName(hotel))).slice(0, 5)
      : [];

  const readMail = () => {
    const r = readBookingEmail(mail);
    if (r.kind === "unknown") return setMailNote({ text: "Não reconheci esse e-mail. Preencha abaixo.", error: true });
    const found: string[] = [];
    if (r.lodging?.name) {
      const match = lodgings.find((l) => normalizeName(l.name) === normalizeName(r.lodging!.name!)) ?? lodgings.find((l) => normalizeName(r.lodging!.name!).includes(normalizeName(l.name)));
      setHotel(match?.name ?? r.lodging.name);
      setHotelId(match?.id ?? null);
      found.push(match ? `${match.name} (está no nosso mapa)` : `${r.lodging.name} (não está no nosso mapa: fica só anotado)`);
    }
    const there = r.segments[0];
    const back = r.segments.length > 1 ? r.segments[r.segments.length - 1] : undefined;
    if (there?.arrives) [setArrive(there.arrives), found.push(`chegada às ${there.arrives}${there.number ? ` (${there.number})` : ""}`)];
    if (there?.number) setArriveNo(there.number);
    if (back?.departs) [setLeave(back.departs), found.push(`volta às ${back.departs}${back.number ? ` (${back.number})` : ""}`)];
    if (back?.number) setLeaveNo(back.number);
    setMail(""); // the e-mail itself is never kept
    setMailNote(found.length ? { text: `Entendi: ${found.join(", ")}. Confira e toque em “Usar no roteiro”.`, error: false } : { text: "Li o e-mail, mas não achei horários. Preencha abaixo.", error: true });
    requestAnimationFrame(() => firstField.current?.focus());
  };

  const apply = () => {
    const next: MyBooking = {
      lodging: hotel.trim() ? { name: hotel.trim(), placeId: hotelId } : null,
      arrival: arrive || arriveNo ? { time: TIME.test(arrive) ? arrive : null, number: arriveNo.trim() || null } : null,
      departure: leave || leaveNo ? { time: TIME.test(leave) ? leave : null, number: leaveNo.trim() || null } : null,
    };
    // The trip is saved on this device so the personal details have a home (and stay out of the URL).
    const url = new URL(window.location.href);
    let tripId = savedId && getTrip(savedId) ? savedId : null;
    if (!tripId) tripId = saveTrip({ ...facts, booking: next }, defaultName)?.id ?? null;
    else updateTrip(tripId, { booking: next });
    if (tripId) url.searchParams.set("salva", tripId);
    const set = (key: string, value: string | null) => (value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
    set("hosp", next.lodging?.placeId ?? null);
    set("chega", next.arrival?.time ?? null);
    set("parte", next.departure?.time ?? null);
    url.searchParams.delete("fixo"); // a new base or new times make a fresh itinerary
    setBooking(next);
    setEditing(false);
    setMailNote(null);
    const parts = [next.lodging?.placeId ? `sai de ${next.lodging.name}` : null, next.arrival?.time ? `chegada às ${next.arrival.time}` : null, next.departure?.time ? `volta às ${next.departure.time}` : null].filter(Boolean);
    setApplied(`Roteiro ajustado${parts.length ? `: ${parts.join(", ")}` : ""}. Salvo em Minhas viagens, neste aparelho.`);
    replace(`${url.pathname}${url.search}`);
    requestAnimationFrame(() => status.current?.focus());
  };

  const clear = () => {
    if (savedId) updateTrip(savedId, { booking: EMPTY });
    const url = new URL(window.location.href);
    ["hosp", "chega", "parte"].forEach((k) => url.searchParams.delete(k));
    setBooking(EMPTY);
    setHotel("");
    setHotelId(null);
    setArrive("");
    setArriveNo("");
    setLeave("");
    setLeaveNo("");
    replace(`${url.pathname}${url.search}`);
  };

  const has = booking.lodging || booking.arrival || booking.departure || current.hosp || current.chega || current.parte;
  if (!editing)
    return (
      <div className={`${s.card} ${s.stackSm} ${s.noPrint}`}>
        <div className={s.between}>
          <strong className={s.row} style={{ gap: 8 }}>
            {icons.ticket} Já tenho reserva
          </strong>
          <button
            type="button"
            className={`${s.linkBtn} ${s.small} ${s.tapTarget}`}
            onClick={() => {
              setEditing(true);
              onOpen();
            }}
          >
            {has ? "Editar" : "Informar"}
          </button>
        </div>
        {applied && (
          <p ref={status} tabIndex={-1} role="status" className={`${s.small} ${s.savedBadge}`} style={{ margin: 0 }}>
            {applied}
          </p>
        )}
        {has ? (
          <ul className={s.bookedList}>
            {(booking.lodging || current.hosp) && (
              <li>
                Hospedagem: <strong>{booking.lodging?.name ?? lodgings.find((l) => l.id === current.hosp)?.name}</strong>
                {current.hosp ? " · o roteiro sai daqui" : " · fora do nosso mapa, só anotada"}
              </li>
            )}
            {(booking.arrival?.time || current.chega) && (
              <li>
                Chegada às <strong>{booking.arrival?.time ?? current.chega}</strong>
                {booking.arrival?.number ? ` · ${booking.arrival.number}` : ""} · o dia 1 começa depois
              </li>
            )}
            {(booking.departure?.time || current.parte) && (
              <li>
                Volta às <strong>{booking.departure?.time ?? current.parte}</strong>
                {booking.departure?.number ? ` · ${booking.departure.number}` : ""} · o último dia termina a tempo
              </li>
            )}
            <li>
              <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={clear}>
                Remover reservas
              </button>
            </li>
          </ul>
        ) : (
          <span className={`${s.small} ${s.muted}`}>Hotel ou {ticket ?? "passagem"} já comprados? Informe e o roteiro se ajusta: sai do seu hotel e respeita os horários.</span>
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
        {icons.ticket} Já tenho reserva
      </strong>
      <details className={s.details}>
        <summary className={s.row} style={{ gap: 8 }}>
          {icons.mail} Colar o e-mail de confirmação
        </summary>
        <div className={s.stackSm} style={{ paddingBottom: 8 }}>
          <textarea className={`${s.input} ${s.tellInput}`} rows={4} value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Cole aqui o texto do e-mail do hotel, da companhia aérea ou da viação." aria-label="Texto do e-mail de confirmação" />
          <button type="button" className={`${s.btnSoft} ${s.tapTarget}`} onClick={readMail} disabled={!mail.trim()}>
            Ler e-mail
          </button>
          <span className={`${s.tiny} ${s.muted}`}>Lido aqui no aparelho e descartado; não enviamos nem guardamos o e-mail.</span>
        </div>
      </details>
      {mailNote && (
        <p className={`${s.small} ${mailNote.error ? s.warnText : ""}`} role="status" style={{ margin: 0 }}>
          {mailNote.text}
        </p>
      )}
      <label className={s.label} htmlFor={`${id}-hotel`}>
        Hospedagem
      </label>
      <input
        ref={firstField}
        id={`${id}-hotel`}
        className={s.input}
        value={hotel}
        autoComplete="off"
        placeholder="Nome do hotel ou pousada"
        onChange={(e) => {
          setHotel(e.target.value);
          setHotelId(null);
        }}
      />
      {suggestions.length > 0 && (
        <ul className={s.addList}>
          {suggestions.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                className={`${s.chip}`}
                onClick={() => {
                  setHotel(l.name);
                  setHotelId(l.id);
                }}
              >
                {l.name} · {l.area}
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className={`${s.tiny} ${s.muted}`}>
        {hotelId ? "Está no nosso mapa: o roteiro passa a sair daqui." : hotel.trim() ? "Fora do nosso mapa: fica anotado, e o roteiro continua saindo do bairro sugerido." : "Escolha da lista para o roteiro sair do seu hotel."}
      </span>
      {mode !== "local" && mode !== "own_car" && (
        <>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>Ida: o {ticket} chega</legend>
            <label className={s.stackSm}>
              <span className={s.small}>Horário de chegada</span>
              <input className={s.input} type="time" value={arrive} onChange={(e) => setArrive(e.target.value)} />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>Nº (opcional)</span>
              <input className={s.input} value={arriveNo} onChange={(e) => setArriveNo(e.target.value)} placeholder={mode === "flight" ? "AD 4567" : ""} autoCapitalize="characters" autoComplete="off" enterKeyHint="next" />
            </label>
          </fieldset>
          <fieldset className={s.bookedGrid}>
            <legend className={s.label}>Volta: o {ticket} sai</legend>
            <label className={s.stackSm}>
              <span className={s.small}>Horário de saída</span>
              <input className={s.input} type="time" value={leave} onChange={(e) => setLeave(e.target.value)} />
            </label>
            <label className={s.stackSm}>
              <span className={s.small}>Nº (opcional)</span>
              <input className={s.input} value={leaveNo} onChange={(e) => setLeaveNo(e.target.value)} autoCapitalize="characters" autoComplete="off" enterKeyHint="done" />
            </label>
          </fieldset>
        </>
      )}
      <span className={`${s.tiny} ${s.muted}`}>Fica salvo só neste aparelho, junto da viagem. Números de voo e o nome digitado não vão no link compartilhado.</span>
      <div className={s.row} style={{ gap: 12 }}>
        <button type="submit" className={s.btn}>
          Usar no roteiro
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
          Cancelar
        </button>
      </div>
    </form>
  );
}
