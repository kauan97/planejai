"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import s from "../toolStyles";
import { currentTripId, isInternal } from "../_ui/track";
import { requestShortCode } from "./short-link";

const MAX = 280;
type State = "idle" | "sending" | "sent" | "failed";
/** What showed the person had used the itinerary before being asked (product-critic, 06/12/2026). */
export type FeedbackSignal = "pdf" | "share" | "scroll";
export const ENGAGED_EVENT = "roteirosc:engaged";
/** Rated once on this page: the other box (after the PDF, or at the end of the itinerary) says thanks too. */
const RATED_EVENT = "roteirosc:rated";
let ratedHere: string | null = null;
export const alreadyRated = () => ratedHere === window.location.search;

/** Tells the itinerary the person used it ("Baixar PDF", "Compartilhar"): the rating box may show. */
export const signalEngaged = (sinal: FeedbackSignal) =>
  window.dispatchEvent(new CustomEvent(ENGAGED_EVENT, { detail: sinal }));

/**
 * "Esse roteiro ajudou?" (06/12/2026, docs/desenho-d1-gravacao.md): one tap on a rating, then an optional
 * short text. The rating is saved with the short link of the itinerary on screen (tech lead, 06/12/2026),
 * so it can be read next to what the person saw. On /avaliar (from the PDF) the code comes in the URL.
 * Since 28/12/2026 the star alone counts: it goes when the page is left (or with "Enviar"), so it is one row per
 * rating, never two. Text typed but not sent stays out: only the button sends it.
 */
export function FeedbackBox({
  destino,
  dias,
  via,
  code,
  sinal,
  onClose,
}: {
  destino?: string;
  dias?: number;
  via: "tela" | "pdf";
  code?: string;
  sinal?: FeedbackSignal;
  /** The bar that shows after the PDF: it can be closed, and then only the box at the end stays. */
  onClose?: () => void;
}) {
  const F = useI18n().t.feedback;
  const titleId = useId();
  const [nota, setNota] = useState(0);
  const [texto, setTexto] = useState("");
  const [publicavel, setPublicavel] = useState(false);
  const [trap, setTrap] = useState("");
  const [state, setState] = useState<State>("idle");
  const form = useRef<HTMLFormElement>(null);
  const thanks = useRef<HTMLParagraphElement>(null);

  // The form opens under the rating: bring "Enviar" above the bottom bar (UX review, 06/12/2026).
  useEffect(() => {
    if (!nota) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    form.current?.scrollIntoView({
      block: "nearest",
      behavior: reduced ? "auto" : "smooth",
    });
  }, [nota > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (state === "sent") thanks.current?.focus();
  }, [state]);

  useEffect(() => {
    const onRated = () => setState("sent");
    window.addEventListener(RATED_EVENT, onRated);
    return () => window.removeEventListener(RATED_EVENT, onRated);
  }, []);

  /** The short link of what was rated, asked for at the star: there is no time to wait for it when the page closes. */
  const linkCode = useRef<string | null>(null);
  const done = () => {
    ratedHere = window.location.search;
    window.dispatchEvent(new Event(RATED_EVENT));
  };
  const post = (r: string | null, withText: boolean) =>
    fetch("/api/avaliacao", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      keepalive: true,
      body: JSON.stringify({
        nota,
        texto: (withText && texto.trim()) || undefined,
        publicavel: withText && publicavel && Boolean(texto.trim()),
        via,
        sinal,
        destino,
        dias,
        r,
        // The tab's itinerary (admin metrics): only the rating number goes to it, never the text.
        rid: via === "tela" ? (currentTripId() ?? undefined) : undefined,
        site: trap,
      }),
    });

  const rate = (n: number) => {
    setNota(n);
    if (via === "tela" && !code && !isInternal()) void requestShortCode().then((c) => (linkCode.current = c));
  };

  const send = async () => {
    if (!nota || state === "sending" || state === "sent") return;
    // The tech lead's devices (?interno=1): the box still works, nothing reaches D1.
    if (isInternal()) return done();
    setState("sending");
    // On the itinerary screen the URL is the itinerary: its short link is what was rated.
    const r = code ?? (via === "tela" ? await requestShortCode() : null);
    try {
      const res = await post(r, true);
      if (res.ok) done();
      else setState("failed");
    } catch {
      setState("failed");
    }
  };

  /** Leaving with a star picked and "Enviar" not tapped: the star goes alone. */
  const leave = () => {
    if (!nota || state === "sending" || state === "sent") return;
    if (!isInternal()) void post(code ?? linkCode.current, false).catch(() => undefined);
    done();
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });
  useEffect(() => {
    const onPageHide = () => leaveRef.current();
    // Phones often drop a hidden tab with no pagehide. Someone in the middle of writing may only be switching apps.
    const onHidden = () => {
      if (document.visibilityState === "hidden" && !form.current?.contains(document.activeElement)) leaveRef.current();
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onHidden);
      leaveRef.current();
    };
  }, []);

  return (
    <section
      className={`${onClose ? s.feedbackBar : s.card} ${s.feedback} ${s.noPrint}`}
      aria-labelledby={titleId}
      data-qa-feedback={onClose ? "bar" : "page"}
    >
      {onClose && (
        <button type="button" className={s.feedbackClose} aria-label={F.close} onClick={onClose}>
          ×
        </button>
      )}
      {/* Always mounted, so the thanks is announced when it appears. */}
      <div role="status">
        {state === "sent" && (
          <p ref={thanks} tabIndex={-1} className={s.feedbackTitle}>
            {F.thanks}
          </p>
        )}
      </div>
      {state !== "sent" && (
        <>
          <h2 id={titleId} className={s.feedbackTitle}>
            {F.title}
          </h2>
          <p className={`${s.small} ${s.muted}`}>{F.hint}</p>
          <div className={s.feedbackRate}>
            <div
              className={s.feedbackStars}
              role="radiogroup"
              aria-label={F.title}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  className={s.feedbackStar}
                  aria-checked={nota === n}
                  aria-label={F.star(n)}
                  onClick={() => rate(n)}
                >
                  <span aria-hidden>{nota >= n ? "★" : "☆"}</span>
                </button>
              ))}
            </div>
            {/* Only once a star is picked (tech lead, 08/12/2026); each star keeps its own label for screen readers. */}
            {nota > 0 && (
              <span className={`${s.small} ${s.muted}`} aria-hidden>
                {F.scale[nota - 1]}
              </span>
            )}
          </div>
          {nota > 0 && (
            <form
              ref={form}
              className={s.feedbackForm}
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <label className={s.field}>
                <span className={s.label}>{F.textLabel}</span>
                <textarea
                  className={`${s.input} ${s.feedbackText}`}
                  value={texto}
                  maxLength={MAX}
                  rows={3}
                  placeholder={F.textPlaceholder}
                  onChange={(e) => setTexto(e.target.value)}
                />
                <span className={`${s.small} ${s.muted}`}>
                  {texto.length}/{MAX}
                </span>
              </label>
              {texto.trim() && (
                <label className={s.feedbackCheck}>
                  <input
                    type="checkbox"
                    checked={publicavel}
                    onChange={(e) => setPublicavel(e.target.checked)}
                  />
                  <span>{F.publish}</span>
                </label>
              )}
              <p className={`${s.small} ${s.muted}`}>{F.privacy}</p>
              {/* Invisible and unreachable for people (inert); form-filling robots fill it and get refused. */}
              <div className={s.feedbackTrap} aria-hidden inert>
                <input
                  type="text"
                  name="ref_hp"
                  tabIndex={-1}
                  autoComplete="off"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className={s.btn}
                aria-disabled={state === "sending"}
              >
                {state === "sending" ? F.sending : F.send}
              </button>
              {state === "failed" && (
                <p className={s.small} role="alert">
                  {F.failed}
                </p>
              )}
            </form>
          )}
        </>
      )}
    </section>
  );
}
