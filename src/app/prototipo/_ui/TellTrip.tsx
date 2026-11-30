"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type ReactNode } from "react";
import { loadOriginIndexClient } from "@/prototype/load-client";
import { searchOrigins } from "@/prototype/origins";
import { DEFAULTS, tripQuery } from "@/prototype/query";
import { pendingQuiz } from "@/prototype/quiz";
import { understand } from "@/prototype/understand";
import { saveTell } from "./tell-store";
import { useDictation } from "./useDictation";
import s from "../prototipo.module.css";

const EXAMPLE = "Ex.: 5 dias em Floripa em março, eu e minha namorada, saindo de Curitiba, até R$ 4 mil. Gostamos de praia tranquila e comida boa.";

/**
 * "Conte sua viagem": free text read by rules in the browser (understand.ts), then the form shows
 * what was understood and the quiz asks only what is missing. No AI, nothing sent: the text stays here.
 */
export function TellTrip({ nextIcon, micIcon }: { nextIcon: ReactNode; micIcon: ReactNode }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const voice = useDictation((said) => setText((t) => (t.trim() ? `${t.trim()} ${said}` : said)));
  const DICTATION_ERROR = {
    denied: "Sem permissão para o microfone. Libere nas configurações do navegador ou digite.",
    "no-speech": "Não ouvi nada. Toque no microfone e fale de novo.",
    network: "A transcrição precisa de internet. Confira a conexão ou digite.",
    other: "Não consegui ouvir agora. Tente de novo ou digite.",
  } as const;

  const submit = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    const u = understand(text);
    let de: string | undefined;
    if (u.originName) {
      // The search index (~55 KB, cached) resolves "curitiba" to its IBGE code.
      await loadOriginIndexClient().catch(() => {});
      de = searchOrigins(u.originName, 1)[0]?.id;
    }
    const found = de ? searchOrigins(u.originName!, 1)[0] : undefined;
    saveTell({
      chips: found ? [...u.chips, `Saindo de ${found.name}, ${found.region}`] : u.chips,
      outside: u.outside,
      kidsWithoutAge: u.kidsWithoutAge,
      originAsked: u.originName,
      originFound: found ? found.id : null,
    });
    // Asked for somewhere we do not cover and no SC destination: "Me recomende" picks among ours.
    const destino = u.trip.destino ?? (u.outside.length ? "auto" : DEFAULTS.destino);
    const trip = { ...DEFAULTS, ...u.trip, destino, ...(de ? { de } : {}) };
    const ja = u.answered.join(",") || undefined;
    // Origin, who goes and how long came in the text (the form's 3 required fields): straight to the
    // questions still missing, with the "Entendi" card and a "Corrigir" back to the form. Otherwise
    // (or with nothing left to ask, so the traveler still sees what was understood), the form.
    const who = u.trip.adultos !== undefined || (u.trip.criancas?.length ?? 0) > 0;
    const complete = Boolean(de) && u.trip.dias !== undefined && who && u.kidsWithoutAge === 0;
    const skipForm = complete && pendingQuiz(trip.destino, u.answered).length > 0;
    router.push(`/prototipo/planejar?${tripQuery(trip, skipForm ? { passo: "1", ja, via: "texto" } : { ja })}`, { transitionTypes: ["forward"] });
  };

  return (
    <form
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
          id={id}
          className={`${s.input} ${s.tellInput}`}
          rows={4}
          placeholder={voice.supported ? `${EXAMPLE} Ou toque no microfone e fale.` : EXAMPLE}
          value={voice.interim ? `${text}${text ? " " : ""}${voice.interim}` : text}
          onChange={(e) => setText(e.target.value)}
          readOnly={voice.listening}
          maxLength={1500}
        />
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
      <span className={`${s.small} ${s.muted}`} role="status" aria-live="polite">
        {voice.listening
          ? "Ouvindo… fale do seu jeito e toque de novo para terminar."
          : voice.error
            ? DICTATION_ERROR[voice.error]
            : "Quem vai, quantos dias, de onde sai, quanto quer gastar, do que gosta. O que faltar, eu pergunto."}
      </span>
      {voice.supported && <span className={`${s.tiny} ${s.muted}`}>Por voz, o áudio é transcrito pelo serviço do seu navegador (Google ou Apple). O Planejaí não guarda o áudio nem o texto.</span>}
      <button type="submit" className={`${s.btn} ${s.btnHero}`} disabled={!text.trim() || busy}>
        {busy ? "Lendo…" : "Montar minha viagem"}
        {nextIcon}
      </button>
      <Link href="/prototipo/planejar" className={`${s.linkBtn} ${s.tapTarget}`} transitionTypes={["forward"]}>
        Prefiro responder passo a passo
      </Link>
    </form>
  );
}
