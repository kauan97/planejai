"use client";

/**
 * First-visit tour of the itinerary (interview, 07/12/2026: "o tour ajudaria muito"). Three short cards in a native
 * <dialog> (bottom sheet on phones, small centred box from 720 px, like ConfirmDialog): what each stop does,
 * Personalizar, and map/PDF/save. "Pular" always there. Shown once per device, 1.5 s after the itinerary
 * appears and only if the traveler has not started scrolling; reopened from "Como usar esta tela".
 */
import { useEffect, useId, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";

export const TOUR_KEY = "planejai:tour-roteiro";
/** The owl's "Personalizar" balloon: the tour's 2nd card says the same, so seeing the tour counts as seeing it. */
const TIP_KEY = "planejai:dica-personalizar";

export const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_KEY) !== null;
  } catch {
    return true; // storage blocked: never nag
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(TOUR_KEY, "1");
    localStorage.setItem(TIP_KEY, "1");
  } catch {}
};

/** Opens the tour by itself on the first itinerary of this device (not on a shared, view-only link). */
export function useFirstTour(enabled: boolean): [boolean, (open: boolean) => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!enabled || tourSeen()) return;
    const startY = window.scrollY;
    const timer = window.setTimeout(() => {
      if (Math.abs(window.scrollY - startY) > 80) return; // already reading: try again on the next itinerary
      setOpen(true);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [enabled]);
  return [open, setOpen];
}

export function RoteiroTour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const T = t.tour;
  const dialog = useRef<HTMLDialogElement>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState(false);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null;
      setStep(0);
      setPhone(window.matchMedia("(max-width: 759px)").matches);
      markSeen();
      d.showModal();
      primary.current?.focus();
    } else if (!open && d.open) {
      d.close();
      opener.current?.focus();
    }
  }, [open]);

  const steps = T.steps;
  const current = steps[step]!;
  const last = step === steps.length - 1;
  return (
    <dialog
      ref={dialog}
      className={`${s.confirmDialog} ${s.tourDialog}`}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={s.confirmBox} key={step}>
        <p className={`${s.tiny} ${s.muted}`} style={{ margin: 0 }}>
          {T.progress(step + 1, steps.length)}
        </p>
        <h2 id={titleId} className={s.confirmTitle}>
          <span aria-hidden>{current.emoji}</span> {current.title}
        </h2>
        <div id={bodyId} className={`${s.small} ${s.stackSm}`}>
          <p style={{ margin: 0 }}>{current.body}</p>
          {step === 0 && phone && <p style={{ margin: 0 }}>{T.phoneHint}</p>}
        </div>
        <div className={s.tourDots} aria-hidden>
          {steps.map((_, i) => (
            <span key={i} data-on={i === step || undefined} />
          ))}
        </div>
        <div className={s.confirmActions}>
          <button type="button" className={`${s.btn} ${s.btnGhost}`} onClick={onClose}>
            {last ? T.close : T.skip}
          </button>
          <button
            ref={primary}
            type="button"
            className={s.btn}
            onClick={() => {
              if (last) onClose();
              else {
                setStep((n) => n + 1);
                requestAnimationFrame(() => primary.current?.focus());
              }
            }}
          >
            {last ? T.done : T.next}
          </button>
        </div>
      </div>
    </dialog>
  );
}
