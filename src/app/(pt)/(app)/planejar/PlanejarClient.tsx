"use client";

import { SwipeHand } from "../_ui/SwipeHand";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { TripParams } from "@/prototype/params";
import { decodeTrip, withLang } from "@/prototype/trip";
import { useI18n } from "@/i18n/context";
import { DEFAULT_ORIGIN_OF } from "@/i18n/lang";
import { tripQuery } from "@/prototype/query";
import { parseAnswered, partyOf, pendingQuiz } from "@/prototype/quiz";
import { withTuneMemory } from "@/prototype/tune-memory";
import { Icon } from "../_ui/Icon";
import { Mascot } from "../_ui/Mascot";
import { Planner } from "./Planner";
import { Understood } from "./Understood";
import { markStart, track } from "../_ui/track";
import s from "../toolStyles";

/**
 * Form and quiz, entirely in the browser: the page is a static shell (no server work per step) and
 * the step and answers come from the URL, which is still the state.
 */
export function PlanejarClient() {
  const params = useSearchParams();
  const { lang, t, path } = useI18n();
  const raw = Object.fromEntries(params);
  const passo = Number(raw.passo);
  // In the quiz, what was marked in "Personalizar" a while ago comes already selected: the questions are the same.
  const fromUrl = withLang(decodeTrip(passo > 0 ? withTuneMemory(raw) : raw), lang);
  // Back from a trip whose city we picked: the form shows "Me recomende" again, unless the traveler already tied the
  // trip to that city (a place they do not want to miss, or their own hotel).
  const reopen = fromUrl.rec && !fromUrl.quero.length && !fromUrl.hosp;
  const decoded: TripParams = { ...fromUrl, rec: false, ...(reopen ? { destino: "auto" as const } : {}) };
  // No origin yet: each language starts from its main market (Spanish: Buenos Aires).
  const trip: TripParams = raw.de ? decoded : { ...decoded, de: DEFAULT_ORIGIN_OF[lang] };
  // Funnel: the form was opened (once per tab; the destination may still be "auto").
  useEffect(() => {
    markStart();
    track("inicio", raw.destino, "form");
    // Opened from the bottom of another page (the footer): start at the top, not where that page was scrolled.
    // A hash (#datas, "Escolher outras datas") still glides to its card.
    if (!location.hash) window.scrollTo(0, 0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const answered = parseAnswered(raw.ja);
  const QUIZ = pendingQuiz(trip.destino, answered, lang, partyOf(trip));
  const step = Number.isInteger(passo) && passo >= 0 && passo <= QUIZ.length ? passo : 0;
  useEffect(() => {
    if (step > 0) track("quiz", raw.destino, `quiz:${step}`, `pergunta-${step}`);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const G = t.guide;
  const hint = step === 0 ? "" : (G.questions[QUIZ[step - 1]!.key] ?? G.fallback);
  // The Spanish home links here with only the default origin: that is not "what I understood".
  // Nor is "Me recomende" alone (the footer's link).
  const filled = Object.keys(raw).some((k) => k !== "passo" && !(k === "de" && raw.de === DEFAULT_ORIGIN_OF[lang]) && !(k === "destino" && raw.destino === "auto"));
  const line = step === 0 ? (filled ? G.formFilled : G.form) : step === QUIZ.length ? G.last(hint) : hint;
  return (
    // key: each step is a fresh component, seeded from the URL (the URL is the state).
    <div className={s.narrow}>
    {raw.via === "texto" && (step === 0 || step === 1) && <Understood fixHref={step === 1 ? `${path("/planejar")}?${tripQuery(trip, { ja: raw.ja, via: "texto" })}` : null} onlyMonth={trip.inicio ? null : trip.mes} />}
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
        ticket: <Icon name="ticket" size={18} />,
        pointer: <SwipeHand size={96} />,
        next: <Icon name="chevronRight" size={18} />,
        back: <Icon name="arrowLeft" size={18} />,
        where: <Icon name="mapPin" size={18} />,
        who: <Icon name="users" size={18} />,
        when: <Icon name="calendar" size={18} />,
        budget: <Icon name="wallet" size={18} />,
      }}
    />
    </div>
  );
}
