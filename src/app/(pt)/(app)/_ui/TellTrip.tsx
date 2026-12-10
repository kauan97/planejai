"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { catalogOf } from "@/prototype/engine";
import { loadDestinationClient, loadOriginIndexClient } from "@/prototype/load-client";
import { matchPlaces } from "@/prototype/understand-places";
import { strollName } from "@/prototype/text";
import { DESTINATIONS } from "@/data/destinations";
import { searchOrigins } from "@/prototype/origins";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { pendingQuiz } from "@/prototype/quiz";
import { understand } from "@/prototype/understand";
import { clearTell, readTellDraft, saveTell, saveTellDraft } from "./tell-store";
import { glideToTell, TELL_ID } from "./tell-glide";
import { useDictation } from "./useDictation";
import s from "../prototipo.module.css";

const EXAMPLE = "Ex.: 5 dias em Floripa em março, eu e minha namorada, saindo de Curitiba, até R$ 4 mil.";

/**
 * "Conte sua viagem": free text read by rules in the browser (understand.ts), then the form shows
 * what was understood and the quiz asks only what is missing. No AI, nothing sent: the text stays here.
 */
export function TellTrip({ nextIcon, micIcon }: { nextIcon: ReactNode; micIcon: ReactNode }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Arriving on /#conte (the footer, from another page) or the hash changing on the home: glide up and focus.
  useEffect(() => {
    const go = () => {
      if (location.hash === `#${TELL_ID}`) requestAnimationFrame(() => glideToTell());
    };
    go();
    addEventListener("hashchange", go);
    return () => removeEventListener("hashchange", go);
  }, []);
  const [busy, setBusy] = useState(false);
  // Back on the home page, the text is still there (this tab only); emptied, it is forgotten.
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    // Reloading the page starts clean (tech lead, 05/12/2026); coming back to the home inside the app keeps the text.
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    setText(nav?.type === "reload" ? "" : readTellDraft());
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) saveTellDraft(text);
  }, [text, restored]);
  // The next screen, ready before the tap (tech lead, 08/12/2026: /planejar took a moment on the first visit).
  useEffect(() => {
    const go = () => router.prefetch("/planejar");
    if ("requestIdleCallback" in window) {
      const handle = requestIdleCallback(go, { timeout: 2500 });
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(go, 1200);
    return () => clearTimeout(timer);
  }, [router]);
  /** Writing: the city index the text needs ("saindo de Curitiba") starts coming now, not on the tap. */
  const warmUp = () => {
    loadOriginIndexClient().catch(() => {});
  };
  const voice = useDictation((said) => setText((t) => (t.trim() ? `${t.trim()} ${said}` : said)));
  const DICTATION_ERROR = {
    denied: "Sem permissão para o microfone. Libere nas configurações do navegador ou digite.",
    "no-speech": "Não ouvi nada. Toque no microfone e fale de novo.",
    network: "A transcrição precisa de internet. Confira a conexão ou digite.",
    other: "Não consegui ouvir agora. Tente de novo ou digite.",
  } as const;

  const submit = async () => {
    if (busy) return;
    // Nothing written: the same button goes to the form, field by field — with nothing from an earlier text.
    if (!text.trim()) {
      clearTell();
      setBusy(true);
      router.push("/planejar", { transitionTypes: ["forward"] });
      return;
    }
    setBusy(true);
    const u = understand(text);
    let de: string | undefined;
    if (u.originName) {
      // The search index (~55 KB, cached) resolves "curitiba" to its IBGE code.
      await loadOriginIndexClient().catch(() => {});
      de = searchOrigins(u.originName, 1)[0]?.id;
    }
    const found = de ? searchOrigins(u.originName!, 1)[0] : undefined;
    // "Não quero perder": places of the destination named in the text (its data is cached for the next screens).
    const known = u.trip.destino && u.trip.destino !== "auto" ? u.trip.destino : null;
    let quero: string[] = [];
    let wanted: string[] = [];
    if (known) {
      await loadDestinationClient(known).catch(() => {});
      try {
        const catalog = catalogOf(known);
        quero = matchPlaces(text, catalog);
        wanted = quero.map((id) => {
          const e = catalog.find((c) => c.id === id)!;
          return e.stroll ? strollName("pt", e.name, DESTINATIONS[known].shortName) : e.name;
        });
      } catch {
        // Data did not load (offline): the text still works without the requests.
      }
    }
    saveTell({
      chips: [...(found ? [...u.chips, `Saindo de ${found.name}, ${found.region}`] : u.chips), ...(wanted.length ? [`Não quero perder: ${wanted.join(", ")}`] : [])],
      outside: u.outside,
      kidsWithoutAge: u.kidsWithoutAge,
      unused: u.unused,
      originAsked: u.originName,
      originFound: found ? found.id : null,
      noDates: u.trip.mes === undefined && !u.trip.meses?.length && !u.trip.inicio && !u.trip.feriado,
    });
    // Asked for somewhere we do not cover and no SC destination: "Me recomende" picks among ours.
    const destino = u.trip.destino ?? (u.outside.length ? "auto" : DEFAULTS.destino);
    const trip = { ...DEFAULTS, ...u.trip, destino, ...(de ? { de } : {}), ...(quero.length ? { quero } : {}) };
    const ja = u.answered.join(",") || undefined;
    // Origin, who goes and how long came in the text (the form's 3 required fields): straight to the
    // questions still missing, with the "Entendi" card and a "Corrigir" back to the form. Otherwise
    // (or with nothing left to ask, so the traveler still sees what was understood), the form.
    const who = u.trip.adultos !== undefined || (u.trip.criancas?.length ?? 0) > 0;
    const complete = Boolean(de) && u.trip.dias !== undefined && who && u.kidsWithoutAge === 0;
    // A window of months or "só em feriadão": the form lists the periods to pick from, so it is never skipped.
    const choosesDates = (u.trip.meses?.length ?? 0) > 1 || u.trip.feriado === true;
    const skipForm = complete && !choosesDates && pendingQuiz(trip.destino, u.answered).length > 0;
    // via=texto: only a form opened from a text shows the "Entendi" card (an old summary never leaks into a new trip).
    router.push(`/planejar?${tripQuery(trip, skipForm ? { passo: "1", ja, via: "texto" } : { ja, via: "texto" })}`, { transitionTypes: ["forward"] });
  };

  return (
    <form
      id={TELL_ID}
      className={s.tell}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className={s.label} htmlFor={id}>
        Conte sua viagem do seu jeito
      </label>
      <div className={s.tellBox}>
        <textarea
          ref={inputRef}
          id={id}
          className={`${s.input} ${s.tellInput}`}
          rows={4}
          placeholder={EXAMPLE}
          value={voice.interim ? `${text}${text ? " " : ""}${voice.interim}` : text}
          onChange={(e) => setText(e.target.value)}
          onFocus={warmUp}
          readOnly={voice.listening}
          maxLength={1500}
        />
        {/* Clear and start over (user interview, 04/12/2026): empties the text and puts the cursor back. */}
        {text && !voice.listening && (
          <button
            type="button"
            className={s.clearBtn}
            aria-label="Limpar o texto"
            onClick={() => {
              setText("");
              inputRef.current?.focus();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden focusable="false">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        )}
        {voice.supported && (
          <button
            type="button"
            className={`${s.micBtn} ${voice.listening ? s.micOn : ""}`}
            onClick={voice.listening ? voice.stop : voice.start}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Parar de ouvir" : "Falar em vez de digitar"}
          >
            {micIcon}
          </button>
        )}
      </div>
      {/* Only says something when there is something to say: listening (with the privacy note, at the
          moment the audio actually goes to the browser's service) or an error. */}
      <span className={`${s.small} ${s.muted}`} role="status" aria-live="polite">
        {voice.listening
          ? "Ouvindo… toque de novo para terminar. O áudio é transcrito pelo seu navegador (Google ou Apple); o Roteiro SC não guarda nada."
          : voice.error
            ? DICTATION_ERROR[voice.error]
            : ""}
      </span>
      <button type="submit" className={`${s.btn} ${s.btnHero} ${busy ? s.btnBusy : ""}`} disabled={busy} aria-busy={busy || undefined}>
        {busy ? (text.trim() ? "Lendo…" : "Abrindo…") : "Montar minha viagem"}
        {!busy && nextIcon}
      </button>
    </form>
  );
}
