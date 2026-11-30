"use client";

import { useSearchParams } from "next/navigation";
import type { TripParams } from "@/prototype/params";
import { decodeTrip as parseTrip } from "@/prototype/trip";
import { tripQuery } from "@/prototype/query";
import { parseAnswered, pendingQuiz } from "@/prototype/quiz";
import { Icon } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import { Planner } from "./Planner";
import { Understood } from "./Understood";
import s from "../prototipo.module.css";

/** One short, useful line per question: what the answer changes in the itinerary. */
const GUIDE: Partial<Record<keyof TripParams, string>> = {
  lugares: "Marque até 3. Eu monto os dias em volta disso.",
  ritmo: "Isso define quantas paradas cabem em cada dia.",
  horario: "Quem acorda tarde ganha mais tempo à noite. Eu ajusto os horários.",
  comida: "Eu procuro restaurante perto de cada passeio, sem atravessar a cidade para almoçar.",
  noite: "Pôr do sol aqui é programa. Posso incluir um mirante todo fim de tarde.",
  locomocao: "Sem carro, eu evito dias longe da sua base.",
  badalado: "Tem lugar lotado e lugar quase deserto, às vezes lado a lado.",
  conhece: "Na primeira vez entram os clássicos. Se já conhece, eu fujo deles.",
  ocasiao: "Se for especial, eu capricho no jantar e na vista.",
  evitar: "O que marcar aqui sai do roteiro.",
};

/**
 * Form and quiz, entirely in the browser: the page is a static shell (no server work per step) and
 * the step and answers come from the URL, which is still the state.
 */
export function PlanejarClient() {
  const params = useSearchParams();
  const raw = Object.fromEntries(params);
  const trip = parseTrip(raw);
  const passo = Number(raw.passo);
  const answered = parseAnswered(raw.ja);
  const QUIZ = pendingQuiz(trip.destino, answered);
  const step = Number.isInteger(passo) && passo >= 0 && passo <= QUIZ.length ? passo : 0;
  const hint = step === 0 ? "" : (GUIDE[QUIZ[step - 1]!.key] ?? "Uma toquinha e seguimos.");
  const line =
    step === 0
      ? Object.keys(raw).some((k) => k !== "passo")
        ? "Confira o que entendi e complete o que faltou. O resto eu resolvo."
        : "Oi! Me conta para onde, quem vai e quando. O resto eu resolvo." : step === QUIZ.length ? `Última pergunta! ${hint} O resto você ajusta no roteiro.` : hint;
  return (
    // key: each step is a fresh component, seeded from the URL (the URL is the state).
    <div className={s.narrow}>
    {(step === 0 || (step === 1 && raw.via === "texto")) && <Understood fixHref={step === 1 ? `/prototipo/planejar?${tripQuery(trip, { ja: raw.ja })}` : null} />}
    <Planner
      key={step}
      initial={trip}
      step={step}
      answered={answered}
      guide={
        step === 0 ? (
          <Mascot size={44} live>
            {line}
          </Mascot>
        ) : (
          <p className={s.quizHint} aria-live="polite">
            <Icon name="lightbulb" size={16} />
            {line}
          </p>
        )
      }
      traveler={{ owl: <Mascot size={36} />, goal: <Icon name="plane" size={16} /> }}
      icons={{
        minus: <Icon name="minus" size={18} />,
        plus: <Icon name="plus" size={18} />,
        locate: <Icon name="locate" size={16} />,
        next: <Icon name="chevronRight" size={18} />,
        back: <Icon name="arrowLeft" size={18} />,
      }}
    />
    </div>
  );
}
