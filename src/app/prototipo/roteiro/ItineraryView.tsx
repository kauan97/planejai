"use client";

import Link from "next/link";
import { Fragment, useContext, useEffect, useState, ViewTransition, type AnchorHTMLAttributes } from "react";
import type { RuntimePhoto as Photo, RuntimePlace as Candidate } from "@/prototype/runtime";
import {
  addPins,
  arrivalPrice,
  originOf,
  buildItinerary,
  catalogOf,
  FREE_SLOT,
  movePins,
  moveTargets,
  pinsOf,
  roleFor,
  setSlotPins,
  buildVersions,
  categoryLabel,
  dayRouteUrl,
  directionsUrl,
  wazeUrl,
  encodePins,
  exampleRange,
  rangeLabel,
  fmt,
  lodgingPrice,
  mapsUrl,
  MONTHS,
  parsePins,
  placePrice,
  regionLabelOf,
  destinationOf,
  photoOf,
  reviewsUrl,
  SLOT_LABEL,
  swapPins,
  websiteOf,
  type ArrivalLeg,
  type Pins,
  type PriceTag,
  type Slot,
  type Stop,
} from "@/prototype/engine";
import { fetchForecast, type DayForecast, type Forecast } from "@/prototype/forecast";
import type { RawSearchParams } from "@/prototype/params";
import { decodeTrip as parseTrip, hasSmallKids, travelerCount, type Category } from "@/prototype/trip";
import { tripQuery } from "@/prototype/query";
import { tuneQuiz } from "@/prototype/quiz";
import type { TripParams } from "@/prototype/params";
import { destinoOf } from "@/prototype/recommend";
import { Icon, type IconName } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import s from "../prototipo.module.css";
import { Actions } from "./Actions";
import { ReplaceContext } from "./replace";
import { DayNav, type DayNavItem } from "./DayNav";
import { AddPlace } from "./AddPlace";
import { SaveTrip } from "./SaveTrip";
import { MyBookings } from "./MyBookings";
import { stayLinks, tripLinks, type BookingLink } from "@/prototype/booking";
import { destinationData, extrasLoaded } from "@/prototype/registry";
import { loadExtrasClient } from "@/prototype/load-client";
import type { Destination } from "@/data/destinations";
import { DAY_COLORS, TripMap, type TripMapDay } from "./TripMap";

/** Same title pattern the public pages will use ("Roteiro de 4 dias em Florianópolis com crianças"). */
export function itineraryTitle(raw: RawSearchParams): string {
  const trip = parseTrip(raw);
  const name = destinationOf(destinoOf(trip)).name;
  const who = trip.criancas.length ? " com crianças" : "";
  return `Roteiro de ${trip.dias} dia${trip.dias > 1 ? "s" : ""} em ${name}${who}`;
}

/**
 * A link that changes the itinerary in place (swap, schedule mode, undo): new URL without a new
 * history entry and without asking the server. Modified clicks (new tab) keep the plain href.
 */
/** Matches a media query on the client (the itinerary only renders in the browser). */
function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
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
let pendingSwap: { day: number; slot: string; from: string } | null = null;
/** Set by "Deixar livre", "Mover para…" and "Adicionar": the line shown once the new itinerary renders. */
let pendingEdit: string | null = null;
export const noteEdit = (text: string) => {
  pendingEdit = text;
};

function StateLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const replace = useContext(ReplaceContext);
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        replace(href);
      }}
    />
  );
}

const KIND_LABEL: Record<Candidate["kind"], string> = {
  beach: "Praia",
  trail: "Trilha",
  restaurant: "Restaurante",
  bar: "Bar",
  attraction: "Atração",
  lodging: "Hospedagem",
  car_rental: "Locadora",
  transit_hub: "Terminal",
};

const SLOT_ICON: Record<Slot, IconName> = { morning: "sun", lunch: "utensils", afternoon: "cloudSun", sunset: "sunset", dinner: "wine", night: "moon" };
const LODGING_LABEL: Record<string, string> = { hotel: "Hotel", guest_house: "Pousada", hostel: "Hostel", apartment: "Apartamento", chalet: "Chalé" };

/** External links open in a new tab so the itinerary stays where the reader left it. */
const EXT = { target: "_blank", rel: "noopener noreferrer" } as const;
const EXT_NOFOLLOW = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;

const minutesLabel = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`;
};
const minutesOfDay = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Idle time between two stops, travel excluded. */
const freeMinutes = (prev: Stop, next: Stop) => minutesOfDay(next.start) - minutesOfDay(prev.end) - (next.travel?.minutes ?? 0);

const forecastLine = (f: DayForecast) =>
  `${f.summary}, ${f.temp_min_c}° a ${f.temp_max_c}°${f.rain_chance !== null ? `, ${Math.round(f.rain_chance * 100)}% de chance de chuva` : ""}`;

const dateLabel = (date: string) => {
  const [, m, d] = date.split("-").map(Number) as [number, number, number];
  return `${d} de ${MONTHS[m - 1]}`;
};

const legIcon = (leg: ArrivalLeg): IconName =>
  /^Voo/.test(leg.label) ? "plane" : /^Ônibus/.test(leg.label) ? "bus" : /^Carro/.test(leg.label) ? "car" : /^Desembarque/.test(leg.label) ? "hourglass" : /antecedência|Check-in|Chegue/.test(leg.label) ? "clock" : "navigation";

function Price({ tag }: { tag: PriceTag }) {
  if (tag.kind === "free")
    return (
      <span className={s.priceTag} data-kind="free">
        <Icon name="circleCheck" size={14} />
        {tag.label}
      </span>
    );
  if (tag.kind === "check")
    return (
      <span className={s.priceTag} data-kind="check">
        <Icon name="info" size={14} />
        {tag.label}
      </span>
    );
  return (
    <span className={s.priceTag} data-kind="range">
      <Icon name="wallet" size={14} />
      {tag.min === 0 ? `Até R$ ${fmt(tag.max)}` : rangeLabel([tag.min, tag.max])} {tag.unit}
    </span>
  );
}

/** The whole itinerary, computed in the browser (the destination data is already loaded). */
export function ItineraryView({ raw }: { raw: RawSearchParams }) {
  const one = (k: string) => (Array.isArray(raw[k]) ? raw[k][0] : raw[k]);
  const trip = parseTrip(raw);
  const destino = destinoOf(trip);
  const destination = destinationOf(destino);
  const versions = buildVersions(trip);
  const version = versions.find((v) => v.id === one("versao")) ?? versions[0]!;
  const skipped = (one("pular") ?? "").split(",").filter(Boolean);
  const pinsRaw = one("fixo");
  const detailed = one("horarios") !== "periodos";
  const itinerary = buildItinerary(trip, version, { skip: new Set(skipped), pins: parsePins(pinsRaw) });
  const forecast = useForecast(itinerary.baseGeo, destination.timezone, itinerary.days.map((d) => d.date));
  const people = travelerCount(trip);
  /** Saved in "Minhas viagens": kept by every link of this screen, so edits update the saved copy. */
  const salva = one("salva") ?? undefined;
  /** A link someone shared "só para ver": no edit controls; "Editar uma cópia" drops the flag. */
  const viewOnly = one("ver") === "1";
  /** "Ideias": places kept aside for later (not in any day), in the URL like the rest of the state. */
  const ideias = (one("ideias") ?? "").split(",").filter((id) => /^[a-z0-9-]+$/.test(id));
  const ideiasParam = (list: string[]) => [...new Set(list)].join(",") || undefined;
  const base = { versao: version.id, horarios: detailed ? undefined : "periodos", salva, ideias: ideiasParam(ideias) };
  /**
   * "Trocar" pins every other stop, so only the chosen one changes, and moves to the next option of
   * the stop's fixed list (it wraps around, so the traveler can always get back to a previous one).
   * No hash: the page must stay where it is, without jumping.
   */
  const swapHref = (day: number, target: Parameters<typeof swapPins>[2], replacement: string) =>
    `/prototipo/roteiro?${tripQuery(trip, { ...base, pular: skipped.join(",") || undefined, fixo: encodePins(swapPins(itinerary, day, target, replacement)) })}`;
  const swapped = Boolean(pinsRaw) || skipped.length > 0;
  /** Any edit ("Deixar livre", "Mover para…", "＋ Adicionar") is a new `fixo`: same mechanism as "Trocar". */
  const editHref = (pins: Pins, ideas: string[] = ideias) =>
    `/prototipo/roteiro?${tripQuery(trip, { ...base, ideias: ideiasParam(ideas), pular: skipped.join(",") || undefined, fixo: encodePins(pins) })}`;
  // Search-only places (Overture) arrive when the traveler opens a search: re-render with them.
  const [, setExtrasTick] = useState(0);
  const needExtras = () => {
    if (!extrasLoaded(destino)) loadExtrasClient(destino).then(() => setExtrasTick((n) => n + 1), () => {});
  };
  const catalog = catalogOf(destino);
  const ideaPlaces = ideias.map((id) => catalog.find((c) => c.id === id)).filter((c) => c !== undefined);
  const [swapNote, setSwapNote] = useState("");
  useEffect(() => {
    if (pendingEdit) {
      setSwapNote(pendingEdit);
      pendingEdit = null;
    }
    const p = pendingSwap;
    if (!p) return;
    const now = itinerary.days[p.day]?.stops.find((x) => x.slot === p.slot)?.place.name;
    if (now === p.from) return; // the new itinerary has not rendered yet
    pendingSwap = null;
    if (now) setSwapNote(`${p.from} trocado por ${now}`);
  });
  useEffect(() => {
    if (!swapped) setSwapNote("");
  }, [swapped]);
  // The "⋯" menus are <details>: close the open one on a tap outside it (and on Esc).
  useEffect(() => {
    const close = (e: Event) => {
      for (const d of document.querySelectorAll<HTMLDetailsElement>(`details.${s.more}[open]`)) {
        if (e.type === "keydown" ? (e as KeyboardEvent).key === "Escape" : !d.contains(e.target as Node)) d.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const modeHref = (periods: boolean) =>
    `/prototipo/roteiro?${tripQuery(trip, { versao: version.id, horarios: periods ? "periodos" : undefined, pular: skipped.join(",") || undefined, fixo: pinsRaw, salva, ideias: base.ideias })}`;
  /** The whole state of the trip (what "Minhas viagens" stores), without the saved-trip id. */
  const stateQuery = new URLSearchParams(
    Object.entries(raw).flatMap(([k, v]) => (k === "salva" || v === undefined ? [] : [[k, Array.isArray(v) ? v[0]! : v] as [string, string]])),
  ).toString();
  const maxLine = Math.max(...version.costs.lines.map((l) => l.value), 1);
  const { climate } = itinerary;
  const first = itinerary.days[0];
  const last = itinerary.days[itinerary.days.length - 1];
  const arrivalTag = arrivalPrice(trip, version);
  const doorToDoor = itinerary.arrivalLegs.reduce((sum, l) => sum + l.minutes, 0);

  const adults = trip.adultos + trip.idosos;
  const totalRange = exampleRange(version.costs.total);
  const perPersonRange = exampleRange(version.costs.perPerson);
  // "Reservar": filled-in searches (plain links until the affiliate programs approve us).
  const origin = originOf(trip);
  const stayOffers: BookingLink[] =
    first && last
      ? stayLinks({
          place: `${version.baseName}, ${destination.name}`,
          city: destination.name,
          uf: "SC",
          checkin: first.date,
          checkout: last.date,
          adults,
          kidAges: trip.criancas,
          pets: trip.pet,
          hostelworldCity: (destination as Destination).hostelworldCity ?? null,
          budgetTravel: version.category === "mochileiro" || version.category === "economico",
        })
      : [];
  const arrivalOffers: BookingLink[] =
    !first || !last
      ? []
      : version.arrival.mode === "flight" && version.arrival.flight && destination.hubs.airport.iata
        ? tripLinks({ mode: "flight", from: version.arrival.flight.from.iata, to: destination.hubs.airport.iata, depart: first.date, back: last.date, adults, kidAges: trip.criancas })
        : version.arrival.mode === "bus" && /^[A-Z]{2}$/.test(origin.region)
          ? tripLinks({ mode: "bus", fromCity: origin.name, fromUf: origin.region, toCity: destination.name, toUf: "SC", depart: first.date, back: last.date })
          : [];
  const lodgingOptions = [
    ...destinationData(destino).places.lodging.map((p) => ({ id: p.id, name: p.name, area: regionLabelOf(destino, p.region ?? "") })),
    ...[...destinationData(destino).extras.values()].filter((p) => p.kind === "lodging").map((p) => ({ id: p.id, name: p.name, area: p.locality ?? regionLabelOf(destino, p.region ?? "") })),
  ];
  // Map: next to the list on wide screens; "Lista | Mapa" on phones. View state only (not in the URL).
  const wide = useMediaQuery("(min-width: 1280px)");
  const [view, setView] = useState<"list" | "map">("list");
  const [mapDay, setMapDay] = useState<number | null>(null);
  const mapDays: TripMapDay[] = itinerary.days.map((d, i) => ({
    number: d.number,
    label: `Dia ${d.number} · ${d.weekday.slice(0, 3)} ${Number(d.date.slice(8, 10))}`,
    color: DAY_COLORS[i % DAY_COLORS.length]!,
    sectionId: `dia-${d.number}`,
    km: d.stops.reduce((sum, x) => sum + (x.travel?.km ?? 0), 0),
    stops: d.stops.map((x, k) => ({
      lat: x.place.geo.lat,
      lng: x.place.geo.lng,
      name: x.place.name,
      kind: KIND_LABEL[x.place.kind],
      when: SLOT_LABEL[x.slot],
      time: detailed && x.start ? `${x.start}–${x.end}` : null,
      travel: x.travel ? `~${x.travel.minutes} min · ${String(x.travel.km).replace(".", ",")} km ${k === 0 ? "da hospedagem" : "da parada anterior"}` : null,
      region: regionLabelOf(destino, x.place.region ?? d.region),
      sunset: x.slot === "sunset" ? d.sunset : null,
      routeUrl: directionsUrl(x.from, x.place.geo),
      anchor: `parada-${d.number}-${x.slot}`,
    })),
  }));
  const showInList = (anchor: string) => {
    setView("list");
    requestAnimationFrame(() => {
      const el = document.getElementById(anchor);
      if (!el) return;
      el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      el.classList.add(s.flash!);
      setTimeout(() => el.classList.remove(s.flash!), 1600);
    });
  };
  const tripMap = (
    <TripMap
      days={mapDays}
      base={{ lat: itinerary.baseGeo.lat, lng: itinerary.baseGeo.lng, name: version.baseName }}
      focusDay={mapDay}
      onFocusDay={setMapDay}
      followScroll={wide}
      onShowInList={showInList}
    />
  );
  const navItems: DayNavItem[] = [
    ...itinerary.days.map((d, i) => ({ id: `dia-${d.number}`, label: `Dia ${d.number}`, sub: `${d.weekday.slice(0, 3)} ${Number(d.date.slice(8, 10))}`, color: DAY_COLORS[i % DAY_COLORS.length] })),
    ...(ideaPlaces.length ? [{ id: "ideias", label: `Ideias (${ideaPlaces.length})` }] : []),
    { id: "resumo", label: "Resumo" },
    { id: "orcamento", label: "Orçamento" },
  ];
  const lastDay = itinerary.days.length - 1;
  /** Day 1: when to leave home so the first stop still works (arrive, check in ~30 min, go out). */
  const arrivalPlan = (() => {
    const start = first?.leaveAt;
    if (!start || doorToDoor === 0) return null;
    const arriveAt = minutesOfDay(start) - 30;
    const leaveHome = arriveAt - doorToDoor;
    const hhmm = (m: number) => {
      const r = Math.round(m / 5) * 5;
      return `${String(Math.floor(r / 60)).padStart(2, "0")}:${String(r % 60).padStart(2, "0")}`;
    };
    if (leaveHome < 5 * 60) return `Viagem longa (~${minutesLabel(doorToDoor)}): saia na véspera ou pule o primeiro programa`;
    return `Saia de casa até ${hhmm(leaveHome)} para chegar por volta de ${hhmm(arriveAt)} (~${minutesLabel(doorToDoor)} porta a porta)`;
  })();
  const departureMinutes = itinerary.departure?.legs.reduce((sum, l) => sum + l.minutes, 0) ?? 0;

  return (
    <div className={s.stackLg}>
      <div className={`${s.tripLayout} ${wide ? s.tripLayoutMap : ""}`}>
        <aside className={s.tripAside}>
          <div className={s.exampleBanner} role="note">
            <Icon name="info" size={16} />
            <span>Preços: faixas de exemplo, não cotações. Descrições e motivos montados a partir do OpenStreetMap e do Wikidata, ainda em revisão.</span>
          </div>

          {viewOnly && (
            <div className={`${s.card} ${s.stackSm} ${s.noPrint}`} role="note">
              <strong>Roteiro compartilhado com você</strong>
              <span className={`${s.small} ${s.muted}`}>Dá para ver, baixar o PDF e abrir as rotas. Quer mudar algo? Edite a sua cópia: o roteiro de quem mandou não muda.</span>
              <Link className={`${s.btnSoft} ${s.tapTarget}`} href={`/prototipo/roteiro?${new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => (k === "ver" || k === "salva" || v === undefined ? [] : [[k, Array.isArray(v) ? v[0]! : v] as [string, string]]))).toString()}`}>
                Editar uma cópia
              </Link>
            </div>
          )}
          <header className={`${s.card} ${s.stack} ${s.enter}`}>
            <Mascot mood={swapped ? "happy" : "celebrate"} size={34}>
              {swapped
                ? "Troquei só esse item; o resto do dia ficou no lugar."
                : "Pronto! Se algo não combinar, toque no ⇄ para trocar."}
            </Mascot>
            <span className={s.overline}>{version.title}</span>
            <h1 className={s.h2}>
              {destination.name}, {trip.dias} dia{trip.dias > 1 ? "s" : ""}
            </h1>
            <div className={s.metaRow}>
              {first && last && (
                <span>
                  <Icon name="calendar" size={16} />
                  {dateLabel(first.date)} a {dateLabel(last.date)}
                </span>
              )}
              <span>
                <Icon name="users" size={16} />
                {people} pessoa{people > 1 ? "s" : ""}
              </span>
              <span>
                <Icon name="house" size={16} />
                {version.baseName}
              </span>
              <span>{categoryLabel(version.category)}</span>
            </div>
            <div className={s.row} style={{ alignItems: "baseline" }}>
              <span className={s.price}>{rangeLabel(totalRange)}</span>
              <span className={`${s.small} ${s.muted}`}>{rangeLabel(perPersonRange)} por pessoa</span>
            </div>
            {itinerary.dateChoice && first && last && (
              <details className={`${s.details} ${s.small}`}>
                <summary>Por que essas datas?</summary>
                <ul className={s.checklist} style={{ paddingBottom: 8 }}>
                  {itinerary.dateChoice.reasons.map((r) => (
                    <li key={r}>
                      <Icon name="check" size={16} />
                      {r}
                    </li>
                  ))}
                  <li className={s.muted}>
                    <Icon name="info" size={16} />
                    Ainda não comparamos preços entre as datas: isso entra com os parceiros de reserva.
                  </li>
                </ul>
                <Link className={s.link} href={`/prototipo/planejar?${tripQuery(trip)}`} transitionTypes={["back"]}>
                  Escolher outras datas
                </Link>
              </details>
            )}
            {!viewOnly && <SaveTrip
              savedId={salva ?? null}
              facts={{
                query: stateQuery,
                destino: destino,
                dias: trip.dias,
                mes: trip.inicio ? null : trip.mes,
                inicio: trip.inicio ?? null,
                people: travelerCount(trip),
              }}
              defaultName={`${destination.shortName} em ${MONTHS[Number((first?.date ?? `2000-${String(trip.mes).padStart(2, "0")}`).slice(5, 7)) - 1]}${trip.criancas.length ? " com as crianças" : ""}`}
              icon={<Icon name="bookmark" size={18} />}
            />}
          </header>

          {!viewOnly && <TunePanel trip={trip} extra={{ versao: version.id, horarios: detailed ? undefined : "periodos", salva, ideias: base.ideias }} swapped={swapped} />}

          <DayNav items={navItems} />
        </aside>

        <div className={s.tripMain}>
          {/* Mode */}
          <div className={`${s.between} ${s.noPrint}`}>
            <h2 className={s.h3}>Dia a dia</h2>
            {!wide && (
              <div className={s.segmented} role="group" aria-label="Ver como">
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
                  <Icon name="list" size={16} /> Lista
                </button>
                <button
                  type="button"
                  aria-pressed={view === "map"}
                  onClick={() => {
                    setView("map");
                    requestAnimationFrame(() => document.querySelector(`.${s.tripMain}`)?.scrollIntoView({ block: "start" }));
                  }}
                >
                  <Icon name="map" size={16} /> Mapa
                </button>
              </div>
            )}
          </div>
          <div className={`${s.between} ${s.noPrint}`} style={!wide && view === "map" ? { display: "none" } : undefined}>
            <span className={`${s.small} ${s.muted}`}>Horários</span>
            <nav className={s.segmented} aria-label="Formato do roteiro">
              <StateLink href={modeHref(false)} aria-current={detailed ? "page" : undefined}>
                Com horários
              </StateLink>
              <StateLink href={modeHref(true)} aria-current={!detailed ? "page" : undefined}>
                Por período
              </StateLink>
            </nav>
          </div>

          {/* Days (or, on phones, the map view) */}
          {!wide && view === "map" ? <div className={s.tripMapFull}>{tripMap}</div> : itinerary.days.map((day, dayIndex) => {
            const f = forecast?.days.get(day.date);
            return (
              <section key={day.number} id={`dia-${day.number}`} className={`${s.card} ${s.day} ${dayIndex < 2 ? s.enter : ""}`} style={{ ["--i" as string]: dayIndex + 1 }}>
                <div className={s.dayHead}>
                  <div className={s.row}>
                    <span className={s.dayNumber} style={{ background: DAY_COLORS[dayIndex % DAY_COLORS.length], color: "#fff" }}>
                      Dia {day.number}
                    </span>
                    <span className={`${s.small} ${s.muted}`}>
                      {day.weekday}, {dateLabel(day.date)} · {regionLabelOf(destino, day.region)}
                    </span>
                  </div>
                  <h3 className={s.h2} style={{ fontSize: 21 }}>
                    {day.title}
                  </h3>
                  <div className={s.metaRow}>
                    {detailed && day.leaveAt && dayIndex === 0 && arrivalPlan ? (
                      <span>
                        <Icon name="clock" size={15} />
                        {arrivalPlan}
                      </span>
                    ) : detailed && day.leaveAt ? (
                      <span>
                        <Icon name="clock" size={15} />
                        Saída da hospedagem às {day.leaveAt}
                      </span>
                    ) : null}
                    {f ? (
                      <span>
                        <Icon name="cloudSun" size={15} />
                        {forecastLine(f)}
                      </span>
                    ) : day.rainChance !== null ? (
                      <span>
                        <Icon name="umbrella" size={15} />
                        {Math.round(day.rainChance * 100)}% de chance histórica de chuva
                      </span>
                    ) : null}
                  </div>
                  {day.tips.map((t) => (
                    <div key={t} className={s.callout}>
                      <Icon name="lightbulb" size={16} />
                      <span>{t}</span>
                    </div>
                  ))}
                </div>

                <div className={s.timeline}>
                  {day.free.map((slot) => (
                    <div key={`free-${slot}`} className={s.freeSlot} style={{ order: day.slots.indexOf(slot) }}>
                      <span>
                        <strong>{SLOT_LABEL[slot]}</strong> · Tempo livre
                      </span>
                      {!viewOnly && (
                        <StateLink className={`${s.linkBtn} ${s.noPrint}`} href={editHref(setSlotPins(itinerary, { day: dayIndex, slot }, null))}>
                          Sugerir algo
                        </StateLink>
                      )}
                    </div>
                  ))}
                  {day.stops.map((stop, i) => {
                    const free = detailed && i > 0 ? freeMinutes(day.stops[i - 1]!, stop) : 0;
                    return (
                      <div key={stop.place.id} id={`parada-${day.number}-${stop.slot}`} className={s.timelineItem} style={{ order: day.slots.indexOf(stop.slot) }}>
                        {(stop.travel || free >= 90) && (
                          <div className={s.connector} aria-hidden={!stop.travel}>
                            <span />
                            <span />
                            <span>
                              {free >= 90 ? (
                                <>
                                  <Icon name="hourglass" size={14} />~{minutesLabel(Math.floor(free / 30) * 30)} {stop.slot === "dinner" ? "para voltar, tomar banho e descansar" : "livres"} ·{" "}
                                </>
                              ) : null}
                              {stop.travel && (
                                <>
                                  <Icon name={version.local === "public_transit" ? "bus" : "car"} size={14} />~{stop.travel.minutes} min {i === 0 ? "da hospedagem" : ""} ·{" "}
                                  {stop.travel.km} km
                                </>
                              )}
                            </span>
                          </div>
                        )}
                        {/* Only the swapped stop animates (short cross-fade); the page itself does not transition. */}
                        <ViewTransition name={`stop-${dayIndex}-${stop.slot}`} update={{ swap: "vt-swap", default: "none" }} default="none">
                          <StopView
                            stop={stop}
                            detailed={detailed}
                            category={version.category}
                            editable={!viewOnly}
                            swapHref={stop.swapTo ? swapHref(dayIndex, { slot: stop.slot }, stop.swapTo) : null}
                            onSwap={() => (pendingSwap = { day: dayIndex, slot: stop.slot, from: stop.place.name })}
                            freeHref={editHref(setSlotPins(itinerary, { day: dayIndex, slot: stop.slot }, FREE_SLOT))}
                            freeNote={`Dia ${day.number} · ${SLOT_LABEL[stop.slot]} ficou livre`}
                            ideaHref={editHref(setSlotPins(itinerary, { day: dayIndex, slot: stop.slot }, FREE_SLOT), [...ideias, stop.place.id])}
                            ideaNote={`${stop.place.name} foi para as ideias`}
                            moves={moveTargets(itinerary, { day: dayIndex, slot: stop.slot }).map((to) => {
                              const there = itinerary.days[to.day]!;
                              const occupant = there.stops.find((x) => x.slot === to.slot);
                              return {
                                note: `${stop.place.name} foi para o dia ${there.number} · ${SLOT_LABEL[to.slot].toLowerCase()}`,
                                label: `Dia ${there.number} · ${SLOT_LABEL[to.slot]}${occupant ? ` (troca com ${occupant.place.name})` : there.free.includes(to.slot) ? " (livre)" : ""}`,
                                href: editHref(movePins(itinerary, { day: dayIndex, slot: stop.slot }, to)),
                              };
                            })}
                            photo={photoOf(destino, stop.place.id)}
                            city={destination.name}
                          />
                        </ViewTransition>
                      </div>
                    );
                  })}
                  {!day.stops.length && !day.free.length && <p className={s.muted}>Dia livre para descansar.</p>}
                </div>
                <div className={`${s.dayTools} ${s.noPrint}`}>
                {day.stops.length > 0 && (
                  <button
                    type="button"
                    className={`${s.linkBtn} ${s.tapTarget}`}
                    onClick={() => {
                      setMapDay(day.number);
                      if (!wide) {
                        setView("map");
                        requestAnimationFrame(() => document.querySelector(`.${s.tripMain}`)?.scrollIntoView({ block: "start" }));
                      }
                    }}
                  >
                    <Icon name="map" size={16} /> Ver no mapa
                  </button>
                )}
                {day.stops.length > 0 && (
                  <a className={`${s.linkBtn} ${s.tapTarget}`} href={dayRouteUrl(itinerary.baseGeo, day.stops.map((x) => x.place.geo))!} {...EXT}>
                    <Icon name="route" size={16} /> Rota do dia no Google Maps
                    <NewTab />
                  </a>
                )}
                {!viewOnly && <AddPlace
                  dayLabel={`Dia ${day.number}`}
                  catalog={catalog}
                  inTrip={new Set(itinerary.days.flatMap((d) => d.stops.map((x) => x.place.id)))}
                  slots={day.slots.map((slot) => ({ slot, label: SLOT_LABEL[slot], occupant: day.stops.find((x) => x.slot === slot)?.place.name ?? null }))}
                  fits={(slot, entry) => roleFor(slot, entry) !== null}
                  hrefFor={(slot, placeId) => editHref(addPins(itinerary, { day: dayIndex, slot }, placeId))}
                  onAdd={(name) => noteEdit(`${name} entrou no dia ${day.number}`)}
                  ideaHrefFor={(placeId) => editHref(pinsOf(itinerary), [...ideias, placeId])}
                  onIdea={(name) => noteEdit(`${name} foi para as ideias`)}
                  onOpen={needExtras}
                  icon={<Icon name="plus" size={16} />}
                />}
                </div>

                {dayIndex === lastDay && itinerary.departure && (
                  <div className={s.departure}>
                    <div className={s.between}>
                      <strong className={s.row} style={{ gap: 8 }}>
                        <Icon name="flagReturn" size={18} />
                        Volta para casa
                      </strong>
                      <span className={s.badge}>~{minutesLabel(departureMinutes)} porta a porta</span>
                    </div>
                    <ul className={s.legs}>
                      {itinerary.departure.legs.map((leg) => (
                        <li key={leg.label}>
                          <Icon name={legIcon(leg)} size={18} />
                          <span>
                            {leg.label}
                            {leg.km !== null ? <span className={s.muted}> · {leg.km} km</span> : null}
                          </span>
                          <span>~{minutesLabel(leg.minutes)}</span>
                        </li>
                      ))}
                    </ul>
                    {itinerary.departure.assumed ? (
                      <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                        Supomos a saída por volta das {itinerary.departure.leaveAt}, depois do último programa. Se o seu{" "}
                        {version.arrival.mode === "flight" ? "voo" : version.arrival.mode === "bus" ? "ônibus" : "horário"} for mais cedo, corte o último item ou informe o horário em “Já tenho reserva”.
                      </p>
                    ) : (
                      <p className={`${s.small}`} style={{ margin: 0 }}>
                        Saia às <strong>{itinerary.departure.leaveAt}</strong> para o seu {version.arrival.mode === "flight" ? "voo" : version.arrival.mode === "bus" ? "ônibus" : "horário"} das {trip.parte}.
                      </p>
                    )}
                  </div>
                )}

                {day.rainPlan && (
                  <div className={s.rainRow}>
                    <Icon name="cloudRain" size={18} />
                    <span style={{ flex: 1 }}>
                      Se chover:{" "}
                      <a className={s.link} href={mapsUrl(day.rainPlan)} {...EXT}>
                        {day.rainPlan.name}
                        <NewTab />
                      </a>
                      <span className={s.muted}> · lugar coberto, {regionLabelOf(destino, day.rainPlan.region ?? day.region)}</span>
                    </span>
                    {day.rainSwapTo && (
                      <StateLink className={`${s.action} ${s.noPrint}`} href={swapHref(dayIndex, "rain", day.rainSwapTo)}>
                        <Icon name="shuffle" size={16} />
                        Trocar
                      </StateLink>
                    )}
                  </div>
                )}
              </section>
            );
          })}

          {/* Ideas: places kept aside, to put into any day later */}
          {ideaPlaces.length > 0 && !viewOnly && !(!wide && view === "map") && (
            <section id="ideias" className={`${s.card} ${s.stack} ${s.day} ${s.noPrint}`} aria-labelledby="ideias-titulo">
              <h2 id="ideias-titulo" className={s.h3}>
                Ideias para encaixar
              </h2>
              <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
                Lugares que você guardou. Coloque num dia quando quiser; eles não entram no PDF.
              </p>
              <ul className={s.ideaList}>
                {ideaPlaces.map((idea) => {
                  const spots = itinerary.days.flatMap((d, dayIndex) =>
                    d.slots
                      .filter((slot) => roleFor(slot, idea) !== null)
                      .map((slot) => {
                        const occupant = d.stops.find((x) => x.slot === slot)?.place.name;
                        return {
                          key: `${d.number}-${slot}`,
                          label: `Dia ${d.number} · ${SLOT_LABEL[slot]}${occupant ? ` (no lugar de ${occupant})` : d.free.includes(slot) ? " (livre)" : ""}`,
                          href: editHref(addPins(itinerary, { day: dayIndex, slot }, idea.id), ideias.filter((x) => x !== idea.id)),
                          note: `${idea.name} entrou no dia ${d.number}`,
                        };
                      }),
                  );
                  return (
                    <li key={idea.id}>
                      <span>
                        <strong>{idea.name}</strong>
                        <span className={s.muted}> · {KIND_LABEL[idea.kind]}</span>
                      </span>
                      <span className={s.row} style={{ gap: 12, flexWrap: "wrap" }}>
                        {spots.length > 0 && (
                          <details className={s.moveMenu}>
                            <summary>
                              <Icon name="calendar" size={16} />
                              Colocar no dia…
                            </summary>
                            <ul>
                              {spots.map((x) => (
                                <li key={x.key}>
                                  <StateLink href={x.href} onClickCapture={() => noteEdit(x.note)}>
                                    {x.label}
                                  </StateLink>
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                        <StateLink className={`${s.linkBtn} ${s.small}`} href={editHref(pinsOf(itinerary), ideias.filter((x) => x !== idea.id))}>
                          Tirar das ideias
                        </StateLink>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Summary: weather, arrival and where to stay */}
          <section id="resumo" className={`${s.stack} ${s.day}`} aria-labelledby="resumo-titulo">
            <h2 id="resumo-titulo" className={s.h3}>
              Resumo
            </h2>

            <div className={`${s.card} ${s.stack}`}>
              {forecast && (
                <>
                  <h3 className={s.h3}>Previsão do tempo</h3>
                  <ul className={s.legs}>
                    {itinerary.days.map((d) => {
                      const f = forecast.days.get(d.date);
                      return (
                        <li key={d.date}>
                          <Icon name={f && f.rain_chance !== null && f.rain_chance >= 0.5 ? "cloudRain" : "cloudSun"} size={18} />
                          <span>
                            Dia {d.number}, {dateLabel(d.date)}
                          </span>
                          <span>{f ? forecastLine(f) : "ainda sem previsão"}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                    Previsão do Open-Meteo para {version.baseName}, consultada em{" "}
                    {new Date(forecast.fetchedAt).toLocaleString("pt-BR", { timeZone: destination.timezone, dateStyle: "short", timeStyle: "short" })}.
                    Previsão muda: confira na véspera.
                  </p>
                  <hr className={s.divider} />
                </>
              )}
              <h3 className={s.h3}>Clima típico de {MONTHS[(first ? Number(first.date.slice(5, 7)) : trip.mes) - 1]}</h3>
              {climate ? (
                <>
                  <div className={s.climate}>
                    <div className={s.stat}>
                      <Icon name="thermometer" size={18} />
                      <span className={s.statValue}>
                        {Math.round(climate.temp_min_c)}°–{Math.round(climate.temp_max_c)}°
                      </span>
                      <span className={s.statLabel}>temperatura média</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="waves" size={18} />
                      <span className={s.statValue}>{climate.sea_temp_c !== null ? `${Math.round(climate.sea_temp_c)}°` : "—"}</span>
                      <span className={s.statLabel}>água do mar</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="cloudRain" size={18} />
                      <span className={s.statValue}>{Math.round(climate.rainy_days)} dias</span>
                      <span className={s.statLabel}>com chuva no mês</span>
                    </div>
                    <div className={s.stat}>
                      <Icon name="umbrella" size={18} />
                      <span className={s.statValue}>{climate.precipitation_mm} mm</span>
                      <span className={s.statLabel}>de chuva no mês</span>
                    </div>
                  </div>
                  <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                    Histórico, não é previsão: média de {climate.period.from.slice(0, 4)} a {climate.period.to.slice(0, 4)} em {regionLabelOf(destino, climate.region)} (Open-Meteo)
                    {climate.sea_period ? `; mar desde ${climate.sea_period.from.slice(0, 4)}` : ""}.
                  </p>
                </>
              ) : (
                <p className={s.muted}>Sem dados de clima para este mês.</p>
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
                {doorToDoor > 0 && <span className={s.badge}>~{minutesLabel(doorToDoor)} porta a porta</span>}
              </div>
              {itinerary.arrivalLegs.length > 0 && (
                <ul className={s.legs}>
                  {itinerary.arrivalLegs.map((leg) => (
                    <li key={leg.label}>
                      <Icon name={legIcon(leg)} size={18} />
                      <span>
                        {leg.label}
                        {leg.km !== null ? <span className={s.muted}> · {leg.km} km</span> : null}
                      </span>
                      <span>~{minutesLabel(leg.minutes)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {arrivalTag && <Price tag={arrivalTag} />}
              {arrivalOffers.length > 0 && <Offers title={version.arrival.mode === "flight" ? "Buscar passagens" : "Buscar ônibus"} links={arrivalOffers} note />}
              <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                {version.arrival.reason}. Tempos e distâncias estimados
                {version.arrival.mode === "flight" ? ": o voo usa a distância em linha reta" : ""}
                {version.arrival.mode !== "flight" ? `: a estrada usa ${destination.roadFactor.toString().replace(".", ",")} vez a distância em linha reta` : ""}.
              </p>
            </div>

            {!viewOnly && (
              <MyBookings
                savedId={salva ?? null}
                facts={{ query: stateQuery, destino, dias: trip.dias, mes: trip.inicio ? null : trip.mes, inicio: trip.inicio ?? null, people: travelerCount(trip) }}
                defaultName={`${destination.shortName} em ${MONTHS[Number((first?.date ?? `2000-${String(trip.mes).padStart(2, "0")}`).slice(5, 7)) - 1]}`}
                lodgings={lodgingOptions}
                onOpen={needExtras}
                current={{ hosp: trip.hosp ?? null, chega: trip.chega ?? null, parte: trip.parte ?? null }}
                mode={version.arrival.mode}
                icons={{ ticket: <Icon name="ticket" size={18} />, mail: <Icon name="mail" size={16} /> }}
              />
            )}

            <div className={`${s.card} ${s.stack}`}>
              <div className={s.stackSm} style={{ gap: 2 }}>
                <h3 className={s.h3}>{itinerary.ownLodging ? `Sua hospedagem: ${itinerary.ownLodging.name}` : `Onde ficar: ${version.baseName}`}</h3>
                {!itinerary.ownLodging && <Price tag={lodgingPrice(version.category)} />}
              </div>
              {!itinerary.ownLodging && (
                <p className={s.small} style={{ margin: 0 }}>
                  {version.pitch}. Todos os dias do roteiro saem daqui, com {categoryLabel(version.category).toLowerCase()} como referência de preço.
                </p>
              )}
              {itinerary.ownLodging ? (
                <p className={`${s.small} ${s.savedBadge}`} style={{ margin: 0 }}>
                  <Icon name="house" size={16} />
                  <span>
                    Você já tem reserva em <strong>{itinerary.ownLodging.name}</strong>: o roteiro sai de lá.
                  </span>
                </p>
              ) : (
                stayOffers.length > 0 && <Offers title={`Buscar hospedagem em ${version.baseName}`} links={stayOffers} note={arrivalOffers.length === 0} />
              )}
              {itinerary.lodging.length > 0 && !itinerary.ownLodging && (
                <details className={`${s.details} ${s.small}`}>
                  <summary>Algumas hospedagens mapeadas no bairro</summary>
                  <ul className={s.plainList}>
                    {itinerary.lodging.map((p) => (
                      <li key={p.id}>
                        <a className={s.link} href={websiteOf(p) ?? mapsUrl(p)} {...EXT_NOFOLLOW}>
                          {p.name}
                          <NewTab />
                        </a>{" "}
                        <span className={s.muted}>· {[LODGING_LABEL[p.tags.tourism ?? ""] ?? "Hospedagem", ...lodgingFacts(p)].join(" · ")}</span>
                      </li>
                    ))}
                  </ul>
                  <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
                    Do OpenStreetMap, sem preço nem disponibilidade: isso entra com os parceiros de reserva.
                  </p>
                </details>
              )}
            </div>

          </section>

          {/* Budget */}
          <section id="orcamento" className={`${s.card} ${s.stack} ${s.day}`}>
            <h2 className={s.h3}>Como distribuímos {trip.orcamento ? `seus R$ ${fmt(trip.orcamento)}` : "o custo"}</h2>
            {version.costs.lines.map((l) => (
              <div key={l.key} className={s.stackSm}>
                <div className={s.costRow}>
                  <span>
                    {l.label} <span className={`${s.small} ${s.muted}`}>· {l.detail}</span>
                  </span>
                  <strong>R$ {fmt(l.value)}</strong>
                </div>
                <div className={s.barTrack}>
                  <div className={s.bar} style={{ width: `${(l.value / maxLine) * 100}%` }} />
                </div>
              </div>
            ))}
            <div className={s.costRow}>
              <span>Reserva para imprevistos (10%)</span>
              <strong>R$ {fmt(version.costs.reserve)}</strong>
            </div>
            <hr className={s.divider} />
            <div className={s.costRow} style={{ fontSize: 18 }}>
              <strong>Total</strong>
              <strong>{rangeLabel(totalRange)}</strong>
            </div>
            {version.costs.gap !== null &&
              (version.costs.gap > 0 ? (
                <div className={s.warn}>
                  <Mascot mood="thinking" size={34} />
                  <span>
                    Esta versão fica cerca de <strong>R$ {fmt(version.costs.gap)}</strong> acima do seu orçamento.{" "}
                    <Link className={s.link} href={`/prototipo/sugestoes?${tripQuery(trip)}`} transitionTypes={["back"]}>
                      Ver como fazer caber
                    </Link>
                  </span>
                </div>
              ) : (
                <div className={s.callout}>
                  <Icon name="piggyBank" size={18} />
                  <span>Cabe no seu orçamento, com R$ {fmt(-version.costs.gap)} de folga.</span>
                </div>
              ))}
          </section>

          {/* Checklist */}
          <section className={`${s.card} ${s.stack}`}>
            <h2 className={s.h3}>Antes de ir</h2>
            <ul className={s.checklist}>
              <li>
                <Icon name="check" size={16} />
                Reservar a hospedagem em {version.baseName}
              </li>
              {version.arrival.mode === "flight" && (
                <li>
                  <Icon name="check" size={16} />
                  Comprar as passagens de ida e volta para o {destination.hubs.airport.short}
                </li>
              )}
              {version.arrival.mode === "bus" && (
                <li>
                  <Icon name="check" size={16} />
                  Comprar as passagens de ônibus de ida e volta ({destination.hubs.bus.short})
                </li>
              )}
              {version.local === "rental_car" && (
                <li>
                  <Icon name="check" size={16} />
                  Reservar o carro (retirada no aeroporto ou no centro)
                </li>
              )}
              {hasSmallKids(trip) && (version.local === "rental_car" || version.arrival.mode === "own_car") && (
                <li>
                  <Icon name="check" size={16} />
                  {version.local === "rental_car"
                    ? "Pedir a cadeirinha ou o assento de elevação na reserva do carro (obrigatório para criança pequena; costuma ter taxa)"
                    : "Levar a cadeirinha ou o assento de elevação (obrigatório para criança pequena)"}
                </li>
              )}
              <li>
                <Icon name="check" size={16} />
                Conferir os horários de restaurantes e atrações: nem todos informam no mapa
              </li>
            </ul>
          </section>

          <div className={`${s.between} ${s.noPrint}`}>
            <Link className={s.linkBtn} href={`/prototipo/sugestoes?${tripQuery(trip)}`} transitionTypes={["back"]}>
              <Icon name="arrowLeft" size={16} />
              Outras versões
            </Link>
            {swapped && (
              <StateLink className={s.linkBtn} href={`/prototipo/roteiro?${tripQuery(trip, base)}`}>
                Desfazer alterações
              </StateLink>
            )}
          </div>
        </div>
        {wide && <aside className={`${s.tripMapSide} ${s.noPrint}`}>{tripMap}</aside>}
      </div>

      <div className={`${s.bottomBar} ${s.noPrint}`}>
        {/* Always in the DOM, so screen readers announce each swap. */}
        <div className={s.swapNote} role="status" aria-live="polite">
          {swapNote && (
            <>
              <span>{swapNote}</span>
              <StateLink className={s.linkBtn} href={`/prototipo/roteiro?${tripQuery(trip, base)}`}>
                Desfazer alterações
              </StateLink>
            </>
          )}
        </div>
        <Actions
          title={`Roteiro ${destination.shortName} · ${version.title}`}
          icons={{ download: <Icon name="download" size={18} />, share: <Icon name="share" size={18} />, check: <Icon name="check" size={18} />, whatsapp: <Icon name="message" size={16} /> }}
        />
      </div>
    </div>
  );
}

/** Screen-reader hint for links that open in a new tab. */
function NewTab() {
  return <span className={s.srOnly}> (abre em nova aba)</span>;
}

function lodgingFacts(p: Candidate): string[] {
  const facts: string[] = [];
  if (p.tags.stars) facts.push(`${p.tags.stars} estrelas`);
  if (p.tags.rooms) facts.push(`${p.tags.rooms} quartos`);
  if (p.tags.internet_access && p.tags.internet_access !== "no") facts.push("Wi-Fi");
  return facts;
}

function StopView({
  editable,
  stop,
  detailed,
  category,
  swapHref,
  onSwap,
  freeHref,
  freeNote,
  ideaHref,
  ideaNote,
  moves,
  photo,
  city,
}: {
  editable: boolean;
  stop: Stop;
  detailed: boolean;
  category: Category;
  swapHref: string | null;
  onSwap: () => void;
  freeHref: string;
  freeNote: string;
  ideaHref: string;
  ideaNote: string;
  moves: { label: string; note: string; href: string }[];
  photo: Photo | null;
  city: string;
}) {
  const { place } = stop;
  const site = websiteOf(place);
  const position = Math.max(1, stop.alternatives.indexOf(place.id) + 1);
  const optionLabel = `opção ${position} de ${Math.max(stop.alternatives.length, position)}`;
  const image = photo;
  return (
    <div className={s.stop}>
      <div className={s.stopTime}>
        {detailed ? (
          <>
            <strong>{stop.start}</strong>
            <span>até {stop.end}</span>
          </>
        ) : (
          <strong>{SLOT_LABEL[stop.slot]}</strong>
        )}
      </div>
      <div className={s.stopRail}>
        <span className={s.stopDot}>
          <Icon name={SLOT_ICON[stop.slot]} size={11} strokeWidth={2.4} />
        </span>
      </div>
      <div className={s.stopBody}>
        <span className={s.stopKind}>
          {detailed ? `${SLOT_LABEL[stop.slot]} · ` : ""}
          {KIND_LABEL[place.kind]}
        </span>
        <span className={s.stopName}>{place.name}</span>
        <ul className={s.reasons}>
          {stop.why.map((w) => (
            <li key={w}>{w}</li>
          ))}
          {stop.hoursNote && <li className={stop.closedAtStart ? s.warnText : undefined}>{stop.hoursNote}</li>}
          {stop.notes.map((n) => (
            <li key={n} className={s.noteText}>
              {n}
            </li>
          ))}
        </ul>
        <div className={s.priceLine}>
          <Price tag={placePrice(place, category)} />
          <a className={`${s.routeLink} ${s.noPrint}`} href={directionsUrl(stop.from, place.geo)} {...EXT}>
            <Icon name="navigation" size={14} />
            Rota
            <NewTab />
          </a>
        </div>
        {image && (
          <figure style={{ margin: "4px 0 0" }}>
            <img className={s.photo} src={image.url} width={image.width} height={image.height} alt={`${place.name}, ${city}`} loading="lazy" decoding="async" />
            <figcaption className={s.credit}>
              Foto: {image.author} ·{" "}
              <a href={image.page_url} {...EXT}>
                {image.license}
                <NewTab />
              </a>
            </figcaption>
          </figure>
        )}
        <div className={`${s.stopActions} ${s.noPrint}`}>
          {!editable ? null : swapHref ? (
            <StateLink className={s.iconAction} href={swapHref} onClickCapture={onSwap} aria-label={`Trocar ${place.name} por outra opção (${optionLabel})`} title={`Trocar (${optionLabel})`}>
              <Icon name="shuffle" size={18} />
            </StateLink>
          ) : (
            <span className={s.iconAction} aria-disabled="true" title="Sem outra opção parecida por perto">
              <Icon name="shuffle" size={18} />
            </span>
          )}
          <details className={s.more}>
            <summary aria-label={`Mais opções para ${place.name}`}>
              <Icon name="ellipsis" size={18} />
              {editable ? "Editar" : "Mais"}
            </summary>
            <div className={s.moreMenu}>
              {stop.description && <p className={s.moreDesc}>{stop.description}</p>}
              {(place.kind === "restaurant" || place.kind === "bar" || place.kind === "attraction") && (
                <a href={reviewsUrl(place, city)} {...EXT}>
                  <Icon name="star" size={16} />
                  Avaliações no Google
                  <NewTab />
                </a>
              )}
              {site && (
                <a href={site} {...EXT_NOFOLLOW}>
                  <Icon name="globe" size={16} />
                  Site
                  <NewTab />
                </a>
              )}
              <a href={mapsUrl(place)} {...EXT}>
                <Icon name="map" size={16} />
                Ver no Google Maps
                <NewTab />
              </a>
              <a href={wazeUrl(place.geo)} {...EXT}>
                <Icon name="navigation" size={16} />
                Ir com o Waze
                <NewTab />
              </a>
              {editable && (
                <StateLink href={freeHref} onClickCapture={() => noteEdit(freeNote)}>
                  <Icon name="hourglass" size={16} />
                  Deixar livre
                </StateLink>
              )}
              {editable && (
                <StateLink href={ideaHref} onClickCapture={() => noteEdit(ideaNote)}>
                  <Icon name="bookmark" size={16} />
                  Guardar nas ideias
                </StateLink>
              )}
              {editable && moves.length > 0 && (
                <details className={s.moveMenu}>
                  <summary>
                    <Icon name="calendar" size={16} />
                    Mover para…
                  </summary>
                  <ul>
                    {moves.map((m) => (
                      <li key={m.href}>
                        <StateLink href={m.href} onClickCapture={() => noteEdit(m.note)}>
                          {m.label}
                        </StateLink>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

/**
 * Forecast straight from Open-Meteo in the browser, only when the trip is within its 16-day
 * horizon (fetchForecast returns null otherwise). Until it answers, the page shows the historical
 * climate, which is always there.
 */
function useForecast(at: { lat: number; lng: number }, timezone: string, dates: string[]): Forecast | null {
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const key = `${at.lat},${at.lng}|${dates.join(",")}`;
  useEffect(() => {
    let alive = true;
    fetchForecast(at, timezone, dates, new Date().toISOString().slice(0, 10)).then((f) => alive && setForecast(f));
    return () => {
      alive = false;
    };
    // `key` covers `at` and `dates`, which are new arrays on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, timezone]);
  return forecast;
}

/**
 * "Ajustar o roteiro": the 6 questions the short quiz no longer asks (comida, horário, locomoção…).
 * Each tap rewrites the URL in place and the itinerary is computed again here, on the device.
 * A new preference starts from a fresh itinerary: manual swaps (fixo/pular) are dropped.
 */
function TunePanel({ trip, extra, swapped }: { trip: TripParams; extra: Record<string, string | undefined>; swapped: boolean }) {
  const screens = tuneQuiz(trip.destino);
  const answered = screens.filter((q) => {
    const v = trip[q.key];
    return Array.isArray(v) ? v.length > 0 : v !== "any";
  }).length;
  const hrefFor = (key: keyof TripParams, next: unknown) => `/prototipo/roteiro?${tripQuery({ ...trip, [key]: next } as TripParams, extra)}`;
  return (
    <details className={`${s.card} ${s.details} ${s.noPrint}`}>
      <summary>
        Ajustar o roteiro
        <span className={`${s.small} ${s.muted}`} style={{ fontWeight: 400, marginLeft: 6 }}>
          {answered ? `${answered} de ${screens.length} preferências` : "comida, horário, locomoção…"}
        </span>
      </summary>
      <div className={s.stack} style={{ paddingBottom: 8 }}>
        {swapped && (
          <p className={`${s.small} ${s.warnText}`} style={{ margin: 0 }}>
            Mudar uma preferência monta o roteiro de novo e desfaz as trocas que você fez.
          </p>
        )}
        {screens.map((q) => {
          const value = trip[q.key];
          const list = Array.isArray(value) ? (value as string[]) : null;
          return (
            <div key={q.key} className={s.stackSm} role="group" aria-label={q.title}>
              <span className={s.label}>{q.title}</span>
              <div className={s.chips}>
                {q.options.map((o) => {
                  const on = list ? list.includes(o.value) : value === o.value;
                  const next = list ? (on ? list.filter((x) => x !== o.value) : [...list, o.value].slice(-(q.multi?.max ?? 1))) : on ? "any" : o.value;
                  return (
                    <StateLink key={o.value} className={s.chip} role="button" aria-pressed={on} href={hrefFor(q.key, next)}>
                      <span aria-hidden>{o.emoji}</span> {o.label}
                    </StateLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

/**
 * "Reservar" links: filled-in searches on the big channels. The note says what they are today
 * (searches on third-party sites); the commission line appears only when a link really is an affiliate one.
 */
function Offers({ title, links, note = false }: { title: string; links: BookingLink[]; note?: boolean }) {
  const affiliate = links.some((l) => l.affiliate);
  return (
    <div className={`${s.stackSm} ${s.noPrint}`}>
      <span className={s.label}>{title}</span>
      <div className={s.offerRow}>
        {links.map((l) => (
          <a key={l.id} className={s.offerBtn} href={l.url} {...EXT_NOFOLLOW}>
            {l.label}
            <Icon name="externalLink" size={14} />
            <NewTab />
          </a>
        ))}
      </div>
      {(note || affiliate) && (
        <span className={`${s.tiny} ${s.muted}`}>
          Buscas já preenchidas em sites de terceiros: não reservamos nada por você.{affiliate ? " Podemos receber comissão; o preço para você não muda." : ""}
        </span>
      )}
    </div>
  );
}
