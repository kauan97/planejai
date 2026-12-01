"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { TripParams } from "@/prototype/params";
import { tripQuery } from "@/prototype/query";
import { pendingQuiz, SKIP_FROM } from "@/prototype/quiz";
import { useI18n } from "@/i18n/context";
import type { UiText } from "@/i18n/ui/pt";
import { PackingTrack } from "../_ui/PackingTrack";
import { DestinationAside, DestinationStrip } from "./DestinationPreview";
import { MustSee } from "./MustSee";
import { OriginField } from "./OriginField";
import s from "../prototipo.module.css";

const destinationChoices = (t: UiText["planner"]): { id: TripParams["destino"]; name: string; emoji: string; hint: string }[] => [
  { id: "florianopolis", name: "Florianópolis", emoji: "🏝️", hint: t.destinations.florianopolis },
  { id: "bombinhas", name: "Bombinhas", emoji: "🐠", hint: t.destinations.bombinhas },
  { id: "urubici", name: "Urubici", emoji: "🏔️", hint: t.destinations.urubici },
  { id: "auto", name: t.recommend, emoji: "🧭", hint: t.destinations.auto },
];

export type PlannerIcons = { minus: ReactNode; plus: ReactNode; locate: ReactNode; next: ReactNode; back: ReactNode };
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

  const QUIZ = pendingQuiz(trip.destino, answered, lang);
  const ja = answered.length ? answered.join(",") : undefined;
  const go = (next: TripParams, nextStep: number) => {
    const forward = { transitionTypes: ["forward"] };
    if (nextStep > QUIZ.length) router.push(`${path("/prototipo/montando")}?${tripQuery(next)}`, forward);
    else router.push(`${path("/prototipo/planejar")}?${tripQuery(next, { passo: String(nextStep), ja })}`, { scroll: true, ...forward });
  };

  /** Previous question (the first one goes back to the form), keeping every answer given so far. */
  const back = () => router.push(`${path("/prototipo/planejar")}?${tripQuery(trip, step > 1 ? { passo: String(step - 1), ja } : { ja })}`, { scroll: true, transitionTypes: ["back"] });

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
    const list = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v].slice(-(screen.multi?.max ?? 1));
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
            <Link className={`${s.link} ${s.small}`} href={`${path("/prototipo/montando")}?${tripQuery(trip)}`} transitionTypes={["forward"]}>
              {L.skip}
            </Link>
          )}
        </div>
        <PackingTrack step={step} total={QUIZ.length} packed={screen.key} owl={traveler.owl} goal={traveler.goal} />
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

function Chips<T extends string>({ options, value, onChange, label }: { options: [T, string][]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className={s.chips} role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} type="button" className={s.chip} aria-pressed={value === v} onClick={() => onChange(v)}>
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

  const setKids = (n: number) => {
    const ages = trip.criancas.slice(0, n);
    while (ages.length < n) ages.push(6);
    update({ criancas: ages });
  };

  return (
    <>
    <form
      className={s.stackLg}
      onSubmit={(e) => {
        e.preventDefault();
        onNext();
      }}
    >
      {guide}
      <h1 className={s.h2}>{L.title}</h1>

      {/* A div group, not a fieldset: Safari places a <legend> on the card border, outside its padding. */}
      <div className={`${s.card} ${s.stackSm} ${s.enter}`} role="group" aria-labelledby="para-onde">
        <span id="para-onde" className={s.label}>
          {L.where}
        </span>
        <div className={s.destGrid}>
          {destinationChoices(L).map((d) => (
            <button key={d.id} type="button" className={s.destOption} aria-pressed={trip.destino === d.id} onClick={() => {
                const clears = d.id !== trip.destino && trip.quero.length > 0;
                update(clears ? { destino: d.id, quero: [] } : { destino: d.id });
                setMustCleared(clears);
                setTappedDestination(true);
              }}
            >
              <span className={s.destEmoji} aria-hidden>
                {d.emoji}
              </span>
              <strong>{d.name}</strong>
              <span className={`${s.small} ${s.muted}`}>{d.hint}</span>
            </button>
          ))}
        </div>
        <DestinationStrip destino={tappedDestination ? trip.destino : null} />
      </div>

      <MustSee destino={trip.destino} value={trip.quero} onChange={(quero) => { update({ quero }); setMustCleared(false); }} />
      <p className={s.srOnly} role="status" aria-live="polite">
        {mustCleared ? L.must.cleared : ""}
      </p>

      <OriginField value={trip.de} onChange={(de) => update({ de })} locateIcon={icons.locate} />

      <div className={`${s.card} ${s.stackSm} ${s.enter}`} style={{ ["--i" as string]: 1 }} role="group" aria-labelledby="quem-vai">
        <span id="quem-vai" className={s.label}>
          {L.who}
        </span>
        <Stepper icons={icons} label={L.adults} value={trip.adultos} min={1} max={12} onChange={(v) => update({ adultos: v })} />
        <Stepper icons={icons} label={L.kids} value={trip.criancas.length} min={0} max={8} onChange={setKids} />
        {trip.criancas.map((age, i) => (
          <div key={i} className={s.between}>
            <label htmlFor={`idade-${i}`} className={s.muted}>
              {L.kidAge(i + 1)}
            </label>
            <select
              id={`idade-${i}`}
              className={s.select}
              style={{ width: 120 }}
              value={age}
              onChange={(e) => update({ criancas: trip.criancas.map((a, j) => (j === i ? Number(e.target.value) : a)) })}
            >
              {Array.from({ length: 18 }, (_, n) => (
                <option key={n} value={n}>
                  {L.age(n)}
                </option>
              ))}
            </select>
          </div>
        ))}
        <Stepper icons={icons} label={L.seniors} value={trip.idosos} min={0} max={8} onChange={(v) => update({ idosos: v })} />
        <div className={s.chips}>
          <button type="button" className={s.chip} aria-pressed={trip.pet} onClick={() => update({ pet: !trip.pet })}>
            {L.pet}
          </button>
          <button type="button" className={s.chip} aria-pressed={trip.mobilidade} onClick={() => update({ mobilidade: !trip.mobilidade })}>
            {L.mobility}
          </button>
        </div>
      </div>

      <div className={`${s.card} ${s.stack} ${s.enter}`} style={{ ["--i" as string]: 2 }}>
        <Stepper icons={icons} label={L.howManyDays} value={trip.dias} min={1} max={15} onChange={(v) => update({ dias: v })} />
        <span className={s.label}>{L.when}</span>
        <div className={s.chips} role="group" aria-label={L.monthAria}>
          {L.months.map((m, i) => (
            <button key={m} type="button" className={s.chip} aria-pressed={!trip.inicio && trip.mes === i + 1} onClick={() => update({ mes: i + 1, inicio: undefined })}>
              {m}
            </button>
          ))}
        </div>
        <label className={`${s.small} ${s.muted}`} htmlFor="inicio">
          {L.exactDate}
        </label>
        <input
          id="inicio"
          type="date"
          className={s.input}
          value={trip.inicio ?? ""}
          onChange={(e) => update(e.target.value ? { inicio: e.target.value, mes: Number(e.target.value.slice(5, 7)) } : { inicio: undefined })}
        />
      </div>

      <details className={`${s.card} ${s.details} ${s.enter}`} style={{ ["--i" as string]: 3 }}>
        <summary>{L.optional}</summary>
        <div className={s.stack} style={{ marginTop: 8 }}>
          <label className={s.label} htmlFor="orcamento">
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
          <span className={s.label}>{L.category}</span>
          <Chips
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
          <span className={s.label}>{L.arrival}</span>
          <Chips
            label={L.arrivalAria}
            value={trip.chegada}
            onChange={(v) => update({ chegada: v })}
            options={[
              ["flight", L.arrivalOptions.flight],
              ["bus", L.arrivalOptions.bus],
              ["own_car", L.arrivalOptions.own_car],
              ["unknown", L.unknown],
            ]}
          />
        </div>
      </details>

      <div className={s.bottomBar}>
        <button type="submit" className={`${s.btn} ${s.btnBlock}`}>
          {L.next}
          {icons.next}
        </button>
      </div>
    </form>
    <DestinationAside destino={trip.destino} />
    </>
  );
}
