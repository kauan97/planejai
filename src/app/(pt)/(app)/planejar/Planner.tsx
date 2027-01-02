"use client";

import { localToday } from "@/prototype/today";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { addTransitionType, startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { candidatePeriods, peaksOf, tripEnd, type Period } from "@/prototype/dates";
import { holidayCountryOf, originById } from "@/prototype/origins";
import { loadOriginClient } from "@/prototype/load-client";
import { RUNTIME_CLIMATE } from "@/prototype/runtime/manifest";
import type { TripParams } from "@/prototype/params";
import { tripQuery } from "@/prototype/query";
import { partyOf, pendingQuiz, SKIP_FROM, toggleOption } from "@/prototype/quiz";
import { forgetTune } from "@/prototype/tune-memory";
import { formatDay } from "@/i18n/day-format";
import { useI18n } from "@/i18n/context";
import type { UiText } from "@/i18n/ui/pt";
import { track } from "../_ui/track";
import { kidsOwed, readTell, settleKids } from "../_ui/tell-store";
import { PackingTrack } from "../_ui/PackingTrack";
import { DestinationAside, DestinationStrip } from "./DestinationPreview";
import { BookedChip } from "./BookedChip";
import { MustSee } from "./MustSee";
import { combinableWith, comboMinDays, comboPair, noCarChosen } from "@/prototype/combo-pairs";
import { DESTINATIONS, LISTED_IDS, type DestinationId } from "@/data/destinations";
import { OriginField } from "./OriginField";
import { DateRange } from "./DateRange";
import { DATES_ANCHOR, WHO_ANCHOR } from "./anchors";
import s from "../toolStyles";

type DestinationChoice = { id: TripParams["destino"]; name: string; emoji: string; hint: string };
const destinationChoices = (t: UiText["planner"]): DestinationChoice[] => ([
  { id: "florianopolis", name: "Florianópolis", emoji: "🏝️", hint: t.destinations.florianopolis },
  { id: "bombinhas", name: "Bombinhas", emoji: "🐠", hint: t.destinations.bombinhas },
  { id: "urubici", name: "Serra Catarinense", emoji: "🏔️", hint: t.destinations.urubici },
  { id: "balneario-camboriu", name: "Balneário Camboriú", emoji: "🎡", hint: t.destinations["balneario-camboriu"] },
  { id: "blumenau", name: "Blumenau", emoji: "🍺", hint: t.destinations.blumenau },
  { id: "garopaba", name: "Garopaba", emoji: "🐋", hint: t.destinations.garopaba },
  { id: "auto", name: t.recommend, emoji: "🧭", hint: t.destinations.auto },
] satisfies DestinationChoice[] as DestinationChoice[]).filter((d) => d.id === "auto" || (LISTED_IDS as readonly string[]).includes(d.id));

/** Set once the traveler scrolled the form past the essentials (where, from, who, when); cleared at the home page (a new trip). */
export const FORM_SEEN_KEY = "planejai:form-seen";

/** `where`, `who`, `when`, `budget`: next to the card titles (06/12/2026, ux-critic), decorative (the words say it). */
export type PlannerIcons = { minus: ReactNode; plus: ReactNode; locate: ReactNode; next: ReactNode; back: ReactNode; ticket: ReactNode; pointer: ReactNode; where: ReactNode; who: ReactNode; when: ReactNode; budget: ReactNode };
/**
 * Moves between the form and the questions without the network (02/01/2027): it is the same static page, only the query
 * changes, and `router.push` asked the server for it on every question (1 s on 4G, ~7 s on a bad signal, with the button
 * looking dead). Next keeps `useSearchParams` in step with the native history.
 */
function goToStep(href: string, direction: "forward" | "back") {
  // A second tap on the question already leaving: the same address twice in the history would make Back look dead.
  if (new URL(href, window.location.href).search === window.location.search) return;
  startTransition(() => {
    addTransitionType(direction);
    window.history.pushState(null, "", href);
  });
}

type Props = {
  initial: TripParams;
  step: number;
  /** Quiz keys the free text already answered ("Conte sua viagem"): skipped. */
  answered: string[];
  guide: ReactNode;
  icons: PlannerIcons;
  traveler: { owl: ReactNode; goal: ReactNode };
};

export function Planner({ initial, step, answered, guide, icons, traveler }: Props) {
  const router = useRouter();
  const { lang, t: ui, path } = useI18n();
  const L = ui.planner;
  const [trip, setTrip] = useState<TripParams>(initial);
  const [picked, setPicked] = useState<string | null>(null);
  const update = (patch: Partial<TripParams>) => setTrip((t) => ({ ...t, ...patch }));

  const QUIZ = pendingQuiz(trip.destino, answered, lang, partyOf(initial));
  // Load "Montando" ahead (its code and static shell), so the step after the last answer never shows a blank page.
  const buildingPath = path("/planejar/montando");
  useEffect(() => router.prefetch(buildingPath), [router, buildingPath]);
  // Each step is a fresh Planner (key={step}) but the same page: only the query changes, so Next keeps the scroll and a
  // phone could land on the footer instead of the next question (tech lead, 12/12/2026). Start every step at the top,
  // unless the page was opened at a section (#datas). In the layout phase: a plain effect only ran after the page
  // transition, so the next question came in by its footer and then jumped to the top (a flicker, 27/12/2026).
  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, []);
  const ja = answered.length ? answered.join(",") : undefined;
  const go = (next: TripParams, nextStep: number) => {
    // Answered here with "Tanto faz" (or nothing marked): an older mark from "Personalizar" must not come back.
    if (step > 0) forgetTune(QUIZ[step - 1]!.key, next);
    if (nextStep > QUIZ.length) router.push(`${path("/planejar/montando")}?${tripQuery(next)}`, { transitionTypes: ["forward"] });
    else goToStep(`${path("/planejar")}?${tripQuery(next, { passo: String(nextStep), ja })}`, "forward");
  };

  /** Previous question (the first one goes back to the form), keeping every answer given so far. */
  const back = () => goToStep(`${path("/planejar")}?${tripQuery(trip, step > 1 ? { passo: String(step - 1), ja } : { ja })}`, "back");

  if (step === 0) return <TripForm trip={trip} update={update} onNext={() => go(trip, 1)} guide={guide} icons={icons} />;

  const screen = QUIZ[step - 1]!;
  const value = trip[screen.key];
  const selected = picked ? [picked] : Array.isArray(value) ? (value as string[]) : [String(value)];
  /** One tap: show the choice for a beat, then move on (the selection is the feedback). */
  const choose = (v: string) => {
    if (picked) return;
    setPicked(v);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => go({ ...trip, [screen.key]: v }, step + 1), reduced ? 0 : 220);
  };
  const toggle = (v: string) => {
    const list = toggleOption(screen, selected, v);
    update({ [screen.key]: list } as Partial<TripParams>);
  };

  return (
    <div className={s.screen}>
      <div className={s.stackSm}>
        <div className={s.between}>
          <span className={`${s.tiny} ${s.muted}`} style={{ fontVariantNumeric: "tabular-nums" }}>
            {L.question(step, QUIZ.length)}
          </span>
          {step >= SKIP_FROM && (
            <Link className={`${s.link} ${s.small}`} href={`${path("/planejar/montando")}?${tripQuery(trip)}`} transitionTypes={["forward"]}>
              {L.skip}
            </Link>
          )}
        </div>
        <PackingTrack step={step} total={QUIZ.length} packed={screen.key} owl={traveler.owl} goal={traveler.goal} lang={lang} />
      </div>

      {guide}

      <div className={s.stackSm}>
        <h1 className={s.h2}>{screen.title}</h1>
        {screen.subtitle && <p className={`${s.muted} ${s.small}`} style={{ margin: 0 }}>{screen.subtitle}</p>}
      </div>

      <div className={s.options} role="group" aria-label={screen.title}>
        {screen.options.map((o, i) => (
          <button
            key={o.value}
            type="button"
            className={`${s.option} ${s.enter}`}
            style={{ ["--i" as string]: i }}
            aria-pressed={selected.includes(o.value)}
            data-exclusive={o.exclusive || undefined}
            onClick={() => (screen.multi ? toggle(o.value) : choose(o.value))}
          >
            <span className={s.emoji} aria-hidden>
              {o.emoji}
            </span>
            <span className={s.optionLabel}>{o.label}</span>
            {o.hint && <span className={`${s.small} ${s.muted}`}>{o.hint}</span>}
          </button>
        ))}
      </div>

      <div className={`${s.bottomBar} ${s.quizBar}`}>
        <button type="button" className={s.backBtn} onClick={back} aria-label={step > 1 ? L.backQuestion : L.backForm}>
          {icons.back}
          <span>{L.back}</span>
        </button>
        {screen.multi ? (
          <button type="button" className={`${s.btn} ${s.btnBlock}`} onClick={() => go(trip, step + 1)}>
            {selected.length ? L.next : L.anyNext}
            {icons.next}
          </button>
        ) : (
          <div className={screen.allowUnknown ? s.actions : undefined}>
            <button type="button" className={`${s.btnGhost} ${s.btnBlock}`} onClick={() => choose("any")}>
              {L.any}
            </button>
            {screen.allowUnknown && (
              <button type="button" className={`${s.btnSoft} ${s.btnBlock}`} onClick={() => choose("unknown")}>
                {L.recommend}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Stepper({ label, value, min, max, onChange, icons }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void; icons: PlannerIcons }) {
  const { t } = useI18n();
  return (
    <div className={s.stepper}>
      <span>{label}</span>
      <span className={s.row}>
        <button type="button" className={s.stepBtn} aria-label={t.planner.less(label)} disabled={value <= min} onClick={() => onChange(value - 1)}>
          {icons.minus}
        </button>
        <span className={s.stepValue} aria-live="polite">
          {value}
        </span>
        <button type="button" className={s.stepBtn} aria-label={t.planner.more(label)} disabled={value >= max} onClick={() => onChange(value + 1)}>
          {icons.plus}
        </button>
      </span>
    </div>
  );
}

const MAX_DAYS = 15;

/** Monthly rain and sea for the form (manifest): the destination's, or the mean of the listed cities for "Me recomende". */
function climateOf(destino: TripParams["destino"]) {
  const ids = destino === "auto" ? (LISTED_IDS as readonly DestinationId[]) : [destino as DestinationId];
  const rows = ids.map((id) => RUNTIME_CLIMATE[id]).filter(Boolean);
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return {
    rainOf: (m: number) => mean(rows.map((r) => r.rain[m - 1]!)),
    seaOf: (m: number) => {
      const seas = rows.flatMap((r) => (r.sea[m - 1] == null ? [] : [r.sea[m - 1]!]));
      // "Me recomende": the beach cities' sea (inland ones have none).
      return seas.length ? mean(seas) : null;
    },
  };
}

/**
 * A card other screens link to with a hash ("Escolher outras datas" → #datas): after the screen transition, glide to it
 * and light it for a moment (an id the router does not know, so it does not jump there first).
 */
function useAnchorArrival(anchor: string, onArrive?: () => void) {
  const card = useRef<HTMLDivElement>(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    let timer = 0;
    const go = () => {
      if (location.hash !== `#${anchor}`) return;
      onArrive?.();
      setArrived(false);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        card.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        card.current?.focus({ preventScroll: true });
        setArrived(true);
      }, reduced ? 0 : 350);
    };
    go();
    // "Informar as datas" in the "Entendi" card above the form sets the hash without leaving the page.
    window.addEventListener("hashchange", go);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", go);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { card, arrived };
}

/**
 * "Quando você pode ir?" (07/12/2026, interview: the old card mixed a "Feriadão = 4 days" preset, one month only,
 * exact dates and a row of long weekends). One model: a window of months (multi-select, with shortcuts), "Só em
 * feriadão" and "menos chuva"; below, up to 3 suggestions, best first, the first one applied. Exact dates stay one
 * tap away. Without a holiday, a suggestion is a month: the engine picks the days in it and says why.
 */
function WhenCard({ trip, update, icons }: { trip: TripParams; update: (patch: Partial<TripParams>) => void; icons: PlannerIcons }) {
  const { t, T, lang, locale } = useI18n();
  const L = t.planner;
  const today = localToday();
  const tomorrow = tripEnd(today, 2);
  const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => formatDay(iso, locale, opts);
  const range = (start: string, last: string) => {
    const sameMonth = start.slice(0, 7) === last.slice(0, 7);
    return `${L.summaryRange(fmt(start, sameMonth ? { day: "numeric" } : { day: "numeric", month: "short" }), fmt(last, { day: "numeric", month: "short" }))} (${fmt(start, { weekday: "short" })}–${fmt(last, { weekday: "short" })})`;
  };
  const monthName = (m: number) => fmt(`2026-${String(m).padStart(2, "0")}-15`, { month: "long" });
  const picked = trip.meses.length ? trip.meses : [trip.mes];
  const climate = useMemo(() => climateOf(trip.destino), [trip.destino]);
  const days = trip.dias;
  // From Argentina, Uruguay or Paraguay the long weekends are theirs (E3): wait for the origin's shard (a few KB).
  const [shardTick, setShardTick] = useState(0);
  useEffect(() => {
    if (!trip.de.startsWith("ext-")) return;
    loadOriginClient(trip.de)
      .then(() => setShardTick((n) => n + 1))
      .catch(() => {});
  }, [trip.de]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const holidayCountry = useMemo(() => holidayCountryOf(originById(trip.de)), [trip.de, shardTick]);
  const periods = useMemo(
    () => candidatePeriods({ months: picked, days, holiday: trip.feriado, sunny: trip.sol, gest: trip.gest, today, rainOf: climate.rainOf, seaOf: climate.seaOf, lang, country: holidayCountry }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [picked.join(","), days, trip.feriado, trip.sol, trip.gest, today, climate, lang, holidayCountry],
  );
  const matches = (p: Period) => (trip.feriado ? trip.inicio === p.start : !trip.inicio && trip.mes === Number(p.start.slice(5, 7)));
  // Nothing said about dates yet (no month, window, holiday or day in the URL): departure and return first, which is
  // what most people expect (tech lead, 10/12/2026); the flexible months stay one tap away.
  const params = useSearchParams();
  const saidWhen = ["mes", "meses", "feriado", "inicio"].some((k) => params.has(k));
  const [exact, setExact] = useState(() => (Boolean(trip.inicio) && !trip.feriado) || !saidWhen);
  const end = trip.inicio ? tripEnd(trip.inicio, trip.dias) : null;
  const peaks = trip.inicio ? peaksOf(trip.inicio, trip.dias, lang) : [];
  const setDays = (n: number) => update({ dias: Math.min(MAX_DAYS, Math.max(1, n)) });
  const apply = (p: Period, extra = 0) =>
    update(trip.feriado ? { inicio: p.start, dias: p.days + extra, mes: Number(p.start.slice(5, 7)) } : { inicio: undefined, mes: Number(p.start.slice(5, 7)) });
  // The first suggestion is applied by itself (the traveler only taps to change it): a picked that no longer holds
  // the chosen period moves to its best one. Exact dates are left alone.
  const holidayExtra = trip.feriado && trip.inicio ? Math.max(0, trip.dias - (periods.find((p) => p.start === trip.inicio)?.days ?? trip.dias)) : 0;
  useEffect(() => {
    if (exact || !periods.length || periods.some(matches)) return;
    if (!trip.feriado && picked.length === 1 && !trip.inicio) return; // one month: the engine picks the days
    apply(periods[0]!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periods, exact]);
  const setWindow = (months: number[]) => {
    const sorted = [...new Set(months)].sort((a, b) => a - b);
    // `mes` follows the picked (the engine and the summary read it); an empty picked keeps the last month.
    if (!sorted.length) return;
    update({ meses: sorted.length > 1 ? sorted : [], mes: sorted.includes(trip.mes) ? trip.mes : sorted[0]!, inicio: trip.feriado ? trip.inicio : undefined });
  };
  const toggleMonth = (m: number) => setWindow(picked.includes(m) ? picked.filter((x) => x !== m) : [...picked, m]);
  const shortcut = L.shortcuts.find((sc) => sc.months.length === picked.length && sc.months.every((m) => picked.includes(m)));
  const pct = (v: number | null) => (v === null ? null : Math.round(v * 100));

  // Came to give dates ("Já tem as datas?", "Escolher outras datas"): open the departure/return pane.
  const { card, arrived } = useAnchorArrival(DATES_ANCHOR, () => setExact(true));

  // Flexible ↔ exact swaps a tall pane for a short one (or back): if the card's top ends up off screen, bring it
  // back, so the traveler never has to scroll up to find the calendar (tech lead, 12/12/2026).
  const switched = useRef(false);
  const switchMode = (toExact: boolean) => {
    switched.current = true;
    setExact(toExact);
  };
  useLayoutEffect(() => {
    if (!switched.current) return;
    switched.current = false;
    const el = card.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    const bar = parseFloat(getComputedStyle(el).scrollMarginTop) || 72;
    if (top < bar || top > innerHeight * 0.5) {
      el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  }, [exact]);

  const summary = trip.inicio && end ? range(trip.inicio, end) : exact ? L.summaryPickDates : L.summaryMonth(monthName(trip.mes));

  return (
    <div
      ref={card}
      tabIndex={-1}
      className={`${s.card} ${s.stack} ${s.enter} ${s.whenCard} ${arrived ? s.whenArrived : ""}`}
      style={{ ["--i" as string]: 3 }}
      role="group"
      aria-labelledby="quando"
    >
      <span id="quando" className={`${s.label} ${s.labelIcon}`}>
        {icons.when}
        {L.windowLabel}
      </span>
      <p className={s.whenSummary} aria-live="polite">
        {/* Departure and return still empty: the days are only the URL default, so no count yet (tech lead, 12/12/2026). */}
        {!(exact && !trip.inicio) && (
          <strong key={trip.dias} className={s.whenDays}>
            {L.daysCount(trip.dias)}
          </strong>
        )}
        <span>{summary}</span>
      </p>

      {exact ? (
        <div className={s.stackSm}>
          <DateRange
            start={trip.inicio}
            days={trip.dias}
            min={tomorrow}
            maxDays={MAX_DAYS}
            onChange={(inicio, dias) => update({ inicio, dias, mes: Number(inicio.slice(5, 7)), meses: [], feriado: false })}
            onClear={() => update({ inicio: undefined })}
          />
          <button
            type="button"
            className={`${s.linkBtn} ${s.tapTarget}`}
            onClick={() => {
              switchMode(false);
              update({ inicio: undefined });
            }}
          >
            {L.backToWindow}
          </button>
        </div>
      ) : (
        <>
          <div className={s.stackSm}>
            <span className={`${s.small} ${s.muted}`}>{L.windowHint}</span>
            <div className={s.chips} role="group" aria-label={L.monthAria}>
              {L.months.map((m, i) => (
                <button key={m} type="button" className={s.chip} aria-pressed={picked.includes(i + 1)} onClick={() => toggleMonth(i + 1)}>
                  {m}
                </button>
              ))}
            </div>
            <div className={s.chips} role="group" aria-label={L.shortcutsAria}>
              {L.shortcuts.map((sc) => (
                <button key={sc.label} type="button" className={`${s.chip} ${s.chipQuiet}`} aria-pressed={shortcut === sc} onClick={() => setWindow(sc.months)}>
                  {sc.label}
                </button>
              ))}
            </div>
            {shortcut?.note && <p className={`${s.small} ${s.muted}`}>{shortcut.note}</p>}
          </div>

          <div className={s.chips}>
            <button type="button" className={s.chip} aria-pressed={trip.feriado} onClick={() => update({ feriado: !trip.feriado, inicio: undefined })}>
              {L.onlyHolidays}
            </button>
            <button type="button" className={s.chip} aria-pressed={trip.sol} onClick={() => update({ sol: !trip.sol })} title={L.sunnyHint}>
              {L.sunny}
            </button>
          </div>

          {!trip.feriado && (
            <div className={s.stackSm}>
              <span className={`${s.small} ${s.muted}`}>{L.howManyDays}</span>
              <div className={s.chips} role="group" aria-label={L.durationAria}>
                {L.presets.map((p) => (
                  <button key={p.days} type="button" className={s.chip} aria-pressed={trip.dias === p.days} onClick={() => setDays(p.days)}>
                    {p.label}
                    <span className={s.chipCount}>{p.days}</span>
                  </button>
                ))}
              </div>
              <Stepper icons={icons} label={L.adjustDays} value={trip.dias} min={1} max={MAX_DAYS} onChange={setDays} />
            </div>
          )}

          {(trip.feriado || picked.length > 1) && (
            <div className={s.stackSm}>
              <span className={`${s.small} ${s.muted}`}>
                <strong>{L.suggestions}</strong> · {trip.feriado ? L.suggestionsHolidays : L.suggestionsMonths}
              </span>
              {periods.length === 0 ? (
                <p className={`${s.small} ${s.noteText}`} role="status">
                  {L.noHolidays}
                </p>
              ) : (
                <div className={s.periodList} role="radiogroup" aria-label={L.suggestions}>
                  {periods.map((p) => {
                    const on = matches(p);
                    const rain = pct(p.rain);
                    const facts = [rain === null ? null : L.rainLine(rain), p.sea === null ? null : L.seaLine(Math.round(p.sea)), p.peaks.length ? L.peakTag(p.peaks.join(T.and)) : null].filter(Boolean);
                    return (
                      <button key={p.start} type="button" role="radio" aria-checked={on} className={s.periodCard} onClick={() => apply(p)}>
                        <strong>{p.holiday ? `${p.holiday} · ${range(p.start, tripEnd(p.start, p.days))}` : monthName(Number(p.start.slice(5, 7)))}</strong>
                        {p.holiday && <span>{L.longWeekendDays(p.days, p.bridge)}{p.optional ? ` · ${L.optionalDayOff}` : ""}</span>}
                        <span className={p.peaks.length ? s.periodPeak : s.muted}>{facts.join(" · ")}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {trip.feriado && trip.inicio && periods.some(matches) && (
                <div className={s.chips}>
                  <button
                    type="button"
                    className={s.chip}
                    aria-pressed={holidayExtra > 0}
                    onClick={() => {
                      const p = periods.find(matches)!;
                      apply(p, holidayExtra > 0 ? 0 : 1);
                    }}
                  >
                    {L.extraDay}
                  </button>
                </div>
              )}
            </div>
          )}

          <button type="button" className={`${s.linkBtn} ${s.tapTarget}`} style={{ justifySelf: "start" }} onClick={() => switchMode(true)}>
            {L.exactDates}
          </button>
        </>
      )}

      {peaks.length > 0 && (
        <p className={`${s.warn} ${s.whenPeak}`} role="note">
          {L.peakWarn(peaks.join(T.and))}
        </p>
      )}
    </div>
  );
}

/**
 * Chips in a row that wraps; with cols, an even grid where "unknown" ("Não sei", "Me recomende") takes the whole last
 * line, so the concrete options line up and the "you pick" one reads apart (23/12/2026, tech lead: "meio jogadas").
 */
function Chips<T extends string>({ options, value, onChange, label, cols }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string; cols?: number }) {
  return (
    <div className={cols ? s.chipGrid : s.chips} style={cols ? { ["--cols" as string]: cols } : undefined} role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" className={`${s.chip} ${cols && v === "unknown" ? s.chipWide : ""}`} aria-pressed={value === v} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

function TripForm({
  trip,
  update,
  onNext,
  guide,
  icons,
}: {
  trip: TripParams;
  update: (p: Partial<TripParams>) => void;
  onNext: () => void;
  guide: ReactNode;
  icons: PlannerIcons;
}) {
  const { t, T, locale } = useI18n();
  const L = t.planner;
  // The budget field keeps what is typed; the trip only gets valid amounts (R$ 100 or more).
  const [budgetText, setBudgetText] = useState(trip.orcamento ? trip.orcamento.toLocaleString(locale) : "");
  /** The destination preview (photos + pin) appears once the traveler taps a destination, not before. */
  const [tappedDestination, setTappedDestination] = useState(false);
  /** Requests belong to one destination: changing it clears them (and says so). */
  const [mustCleared, setMustCleared] = useState(false);

  // "Continuar" waits after the last card until the essentials (where, from, who, when) were seen; then it is fixed at the
  // bottom, also back from the quiz, until a new trip starts at the home page. It used to wait for the whole form
  // (tech lead, 05/12/2026); revised with their ok on 26/12/2026, because people left before the first question.
  const extrasRef = useRef<HTMLHeadingElement>(null);
  const [seenAll, setSeenAll] = useState(false);
  /** The bar was released on this visit: it slides in (not when it was already there). */
  const [released, setReleased] = useState(false);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(FORM_SEEN_KEY) === "1";
    } catch {}
    if (seen) return setSeenAll(true);
    const el = extrasRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setSeenAll(true);
        setReleased(true);
        try {
          sessionStorage.setItem(FORM_SEEN_KEY, "1");
        } catch {}
        io.disconnect();
      },
      // Everything above the screen counts too: a jump past the title (keyboard, End) has gone by the essentials.
      { threshold: 1, rootMargin: "100000px 0px 0px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Funnel: the first touch of each card, once per tab (a real touch: cards also update the trip by themselves).
  const uses = (card: string) => {
    const mark = () => track("formulario", trip.destino, card, card);
    return { onClickCapture: mark, onChangeCapture: mark };
  };

  // Ages start empty ("Idade?"), never presumed: the trip (and so the URL) only gets the chosen ones, and "Continuar"
  // points at the first one missing (26/12/2026).
  const [ages, setAges] = useState<(number | null)[]>(trip.criancas);
  const [askAges, setAskAges] = useState(false);
  // "2 crianças" in "Conte sua viagem", without ages: they are here waiting for the age, never silently left out.
  // `via=texto`, as in the "Entendi" card: an old text never adds children to another trip.
  const fromText = useSearchParams().get("via") === "texto";
  useEffect(() => {
    if (fromText) setAges((now) => [...now, ...Array<null>(kidsOwed(readTell(), now.length)).fill(null)]);
  }, [fromText]);
  const missingAge = ages.indexOf(null);
  const changeAges = (next: (number | null)[]) => {
    setAges(next);
    update({ criancas: next.filter((a): a is number => a !== null) });
  };
  const setKids = (n: number) => {
    setAskAges(false);
    changeAges(Array.from({ length: n }, (_, i) => ages[i] ?? null));
  };
  const who = useAnchorArrival(WHO_ANCHOR);

  return (
    <form
      className={s.stackLg}
      onSubmit={(e) => {
        e.preventDefault();
        if (missingAge >= 0) {
          setAskAges(true);
          const field = document.getElementById(`idade-${missingAge}`);
          field?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
          field?.focus({ preventScroll: true });
          return;
        }
        if (fromText) settleKids(ages.length);
        onNext();
      }}
    >
      {guide}
      <h1 className={s.h2}>{L.title}</h1>

      {/* The cards: the desktop preview hangs beside them, starting at the top of the first one. */}
      <div className={`${s.stackLg} ${s.formBody}`}>
      <DestinationAside destino={trip.destino} />
      {/* A div group, not a fieldset: Safari places a <legend> on the card border, outside its padding. */}
      <div className={`${s.card} ${s.stackSm} ${s.enter}`} role="group" aria-labelledby="para-onde" {...uses("f-origem")}>
        <span id="para-onde" className={`${s.label} ${s.labelIcon}`}>
          {icons.where}
          {L.where}
        </span>
        <div className={s.destGrid}>
          {destinationChoices(L).map((d) => (
            <button key={d.id} type="button" className={s.destOption} aria-pressed={trip.destino === d.id} onClick={() => {
                const clears = d.id !== trip.destino && trip.quero.length > 0;
                // The second city of a combined trip goes when it no longer pairs with the new destination.
                const keepCom = trip.com && d.id !== "auto" && d.id !== trip.com && comboPair(d.id as DestinationId, trip.com) ? trip.com : undefined;
                update(clears ? { destino: d.id, quero: [], com: keepCom } : { destino: d.id, com: keepCom });
                setMustCleared(clears);
                setTappedDestination(true);
              }}
            >
              <span className={s.destEmoji} aria-hidden>
                {d.emoji}
              </span>
              <strong>{d.name}</strong>
              <span className={`${s.small} ${s.muted}`}>{d.hint}</span>
              {/* Combined trip: the second city inside the chosen card ("+ 🏝️ Florianópolis"). */}
              {trip.destino === d.id && trip.com && (() => {
                const other = destinationChoices(L).find((c) => c.id === trip.com);
                return other ? (
                  <span className={s.destPlus}>
                    <span aria-hidden className={s.destEmoji}>+ {other.emoji}</span>
                    <span>{other.name}</span>
                  </span>
                ) : null;
              })()}
            </button>
          ))}
        </div>
        <DestinationStrip destino={tappedDestination ? trip.destino : null} />
        {trip.destino !== "auto" && <JoinCity trip={trip} update={update} />}
      </div>

      <div className={s.contents} {...uses("f-origem")}>
        <OriginField value={trip.de} onChange={(de) => update({ de })} locateIcon={icons.locate} />
      </div>

      <div
        ref={who.card}
        tabIndex={-1}
        className={`${s.card} ${s.stackSm} ${s.enter} ${s.whenCard} ${who.arrived ? s.whenArrived : ""}`}
        style={{ ["--i" as string]: 2 }}
        role="group"
        aria-labelledby="quem-vai"
        {...uses("f-quem")}
      >
        <span id="quem-vai" className={`${s.label} ${s.labelIcon}`}>
          {icons.who}
          {L.who}
        </span>
        <Stepper icons={icons} label={L.adults} value={trip.adultos} min={trip.idosos > 0 ? 0 : 1} max={12} onChange={(v) => update({ adultos: v })} />
        <Stepper icons={icons} label={L.kids} value={ages.length} min={0} max={8} onChange={setKids} />
        <p id="falta-idade" role="alert" className={askAges && missingAge >= 0 ? s.fieldMissing : s.srOnly}>
          {askAges && missingAge >= 0 ? L.ageMissing(ages.length) : ""}
        </p>
        {ages.map((age, i) => (
          <div key={i} className={s.between}>
            <label htmlFor={`idade-${i}`} className={s.muted}>
              {L.kidAge(i + 1)}
            </label>
            <select
              id={`idade-${i}`}
              className={s.select}
              style={{ width: 120 }}
              value={age ?? ""}
              aria-invalid={askAges && age === null ? true : undefined}
              aria-describedby={askAges && age === null ? "falta-idade" : undefined}
              onChange={(e) => changeAges(ages.map((a, j) => (j === i ? Number(e.target.value) : a)))}
            >
              {age === null && (
                <option value="" disabled>
                  {L.agePick}
                </option>
              )}
              {Array.from({ length: 18 }, (_, n) => (
                <option key={n} value={n}>
                  {L.age(n)}
                </option>
              ))}
            </select>
          </div>
        ))}
        <Stepper icons={icons} label={L.seniors} value={trip.idosos} min={trip.adultos === 0 ? 1 : 0} max={8} onChange={(v) => update({ idosos: v })} />
        <div className={s.chips}>
          <button type="button" className={s.chip} aria-pressed={trip.pet} onClick={() => update({ pet: !trip.pet })}>
            {L.pet}
          </button>
          <button type="button" className={s.chip} aria-pressed={trip.mobilidade} onClick={() => update({ mobilidade: !trip.mobilidade })}>
            {L.mobility}
          </button>
          {/* Pregnancy (07/12/2026): read from the text or ticked here, and removed in one tap. */}
          <button type="button" className={s.chip} aria-pressed={trip.gest} data-jornada="nao" onClick={() => update({ gest: !trip.gest })}>
            {L.pregnant}
          </button>
        </div>
      </div>

      <div className={s.contents} {...uses("f-quando")}>
        <WhenCard trip={trip} update={update} icons={icons} />
      </div>

      {/* The essentials end here (26/12/2026): from this title on, everything is optional and "Continuar" is at hand. */}
      <h2 ref={extrasRef} className={`${s.h3} ${s.extrasTitle}`}>
        {L.extras}
      </h2>

      <div className={s.contents} {...uses("f-extras")}>
      <MustSee destino={trip.destino} value={trip.quero} onChange={(quero) => { update({ quero }); setMustCleared(false); }} />
      <p className={s.srOnly} role="status" aria-live="polite">
        {mustCleared ? L.must.cleared : ""}
      </p>
      </div>

      <div className={s.contents} {...uses("f-extras")}>
      <BookedChip trip={trip} update={update} icons={{ ticket: icons.ticket }} />
      </div>

      {/* Always open (tech lead, 12/12/2026): collapsed, people went past it and never set the budget. */}
      <div className={`${s.card} ${s.enter}`} style={{ ["--i" as string]: 4 }} role="group" aria-labelledby="preferencias" {...uses("f-extras")}>
        <span id="preferencias" className={`${s.label} ${s.labelIcon}`}>
          {icons.budget}
          {L.optional}
          <span className={s.optionalTag}>{L.optionalTag}</span>
        </span>
        {/* Three questions, each a block under a line, like the rows of "Quem vai?" (23/12/2026). */}
        <div className={s.prefBlock}>
          <label className={s.prefLabel} htmlFor="orcamento">
            {L.budget}
          </label>
          <div className={s.moneyField}>
            <span aria-hidden>R$</span>
            <input
              id="orcamento"
              className={s.input}
              inputMode="numeric"
              autoComplete="off"
              placeholder={L.budgetPlaceholder}
              value={budgetText}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 7);
                const n = Number(digits);
                setBudgetText(digits ? n.toLocaleString(locale) : "");
                update({ orcamento: n >= 100 ? n : undefined });
              }}
            />
          </div>
          {budgetText && !trip.orcamento && <span className={`${s.small} ${s.muted}`}>{L.budgetMin}</span>}
        </div>
        <div className={s.prefBlock}>
          <span className={s.prefLabel} aria-hidden>
            {L.category}
          </span>
          <Chips
            cols={2}
            label={L.category}
            value={trip.categoria}
            onChange={(v) => update({ categoria: v })}
            options={[
              ["mochileiro", T.category.mochileiro],
              ["economico", T.category.economico],
              ["conforto", T.category.conforto],
              ["luxo", T.category.luxo],
              ["unknown", L.unknown],
            ]}
          />
        </div>
        <div className={s.prefBlock}>
          <span className={s.prefLabel} aria-hidden>
            {L.arrival}
          </span>
          <Chips
            cols={3}
            label={L.arrivalAria}
            value={trip.chegada}
            onChange={(v) => update({ chegada: v })}
            options={[
              ["flight", L.arrivalOptions.flight],
              ["bus", L.arrivalOptions.bus],
              ["own_car", L.arrivalOptions.own_car],
              ["unknown", L.arrivalOptions.unknown],
            ]}
          />
        </div>
      </div>

      </div>
      <ScrollHint icon={icons.pointer} label={L.scrollHint} />
      {/* After the last card until the essentials were seen, then fixed (see seenAll). */}
      <div className={`${s.bottomBar} ${seenAll ? `${s.bottomBarStay} ${released ? s.bottomBarReleased : ""}` : s.bottomBarInline}`} {...uses("f-continuar")}>
        <button type="submit" className={`${s.btn} ${s.btnBlock}`}>
          {L.next}
          {icons.next}
        </button>
      </div>
    </form>
  );
}


/**
 * "＋ Juntar outra cidade" (combined trip, stage A, 05/12/2026): hidden behind a tap, only the coast pairs.
 * Picking a city with too few days raises the days to the minimum and says so (2 nights in each city).
 */
function JoinCity({ trip, update }: { trip: TripParams; update: (patch: Partial<TripParams>) => void }) {
  const { t } = useI18n();
  const J = t.planner.join;
  const destino = trip.destino as DestinationId;
  // Without a car (bus, Uber, on foot), only the pairs that work without one (Floripa + BC).
  const options = combinableWith(destino).filter((id) => !(noCarChosen(trip.locomocao) && comboPair(destino, id)!.needsCar));
  const [open, setOpen] = useState(Boolean(trip.com));
  const [raised, setRaised] = useState<number | null>(null);
  if (!options.length) return null;
  if (!open)
    return (
      <button type="button" className={`${s.linkBtn} ${s.tapTarget}`} onClick={() => setOpen(true)} style={{ justifySelf: "start" }}>
        {J.open}
      </button>
    );
  return (
    <div className={s.stackSm} role="group" aria-label={J.label}>
      <span className={s.label}>{J.label}</span>
      <div className={s.chips}>
        {options.map((id) => (
          <button
            key={id}
            type="button"
            className={s.chip}
            aria-pressed={trip.com === id}
            onClick={() => {
              if (trip.com === id) {
                update({ com: undefined });
                setRaised(null);
                return;
              }
              const min = comboMinDays(destino, id, trip.inicio ? Number(trip.inicio.slice(5, 7)) : trip.mes, trip.criancas)!;
              update(trip.dias < min ? { com: id, dias: min } : { com: id });
              setRaised(trip.dias < min ? min : null);
            }}
          >
            {trip.com === id ? "✓" : "＋"} {DESTINATIONS[id].name}
          </button>
        ))}
      </div>
      <span className={`${s.small} ${s.muted}`} role="status" aria-live="polite">
        {raised ? J.raised(raised) : trip.com ? `${J.how}${comboPair(destino, trip.com)?.needsCar ? ` ${J.byCar}` : ""}` : J.hint}
      </span>
    </div>
  );
}

/**
 * Phones (tech lead, 05/12/2026): a translucent right hand, tilted, on the right side of the screen, swiping up
 * while the page itself scrolls a little with it (twice), so the traveler sees there is more below. No caption
 * on screen (the label is for screen readers). Gone at the first touch, wheel or key; reduced motion: still hand,
 * no scrolling.
 */
function ScrollHint({ icon, label }: { icon: ReactNode; label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia("(max-width: 599px)").matches;
    const below = document.documentElement.scrollHeight - window.innerHeight > 240;
    // Opened at a section ("Escolher outras datas" → #datas): the page is already going there, no hint.
    if (!phone || !below || window.scrollY > 80 || window.location.hash) return;
    // Once per device (ux-critic, 06/12/2026): whoever saw it already knows the form goes on below.
    const SEEN = "planejai:dica-rolar";
    try {
      if (localStorage.getItem(SEEN)) return;
      localStorage.setItem(SEEN, "1");
    } catch {
      // private mode: show it, nothing to remember
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const timers: number[] = [];
    const stop = () => {
      setShow(false);
      cancelAnimationFrame(raf);
      timers.forEach((id) => window.clearTimeout(id));
      for (const e of ["touchstart", "wheel", "keydown", "pointerdown"]) window.removeEventListener(e, stop);
    };
    for (const e of ["touchstart", "wheel", "keydown", "pointerdown"]) window.addEventListener(e, stop, { passive: true });
    /** The page follows the finger: down a little while the hand goes up, then back (CYCLE ms, like the CSS). */
    const CYCLE = 1800;
    const nudge = () => {
      const top = window.scrollY;
      const t0 = performance.now();
      const frame = (now: number) => {
        const p = (now - t0) / CYCLE;
        if (p >= 1) return window.scrollTo(0, top);
        // 20%–75% of the cycle: up to 70 px down (the swipe); then ease back to the top.
        const y = p < 0.2 ? 0 : p < 0.75 ? 70 * Math.sin((((p - 0.2) / 0.55) * Math.PI) / 2) : 70 * (1 - (p - 0.75) / 0.25);
        window.scrollTo(0, top + y);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    timers.push(
      window.setTimeout(() => {
        setShow(true);
        if (reduced) return;
        nudge();
        timers.push(window.setTimeout(nudge, CYCLE));
      }, 900),
    );
    return stop;
  }, []);
  if (!show) return null;
  return (
    <div className={s.scrollHint} role="note">
      <span className={s.scrollHintHand} aria-hidden>
        <span className={s.scrollHintTilt}>{icon}</span>
      </span>
      <span className={s.srOnly}>{label}</span>
    </div>
  );
}
