"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import { Mascot } from "../_ui/Mascot";
import { track } from "../_ui/track";
import s from "../prototipo.module.css";
import { TOUR_KEY } from "./RoteiroTour";

/** Seen once per device; the dot on the button stays until the panel is first opened. */
const SEEN_KEY = "planejai:dica-personalizar";
export const USED_KEY = "planejai:personalizar-usado";
const HIDE_AFTER_MS = 8000;

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return "x"; // storage blocked: behave as already seen/used (never nag)
  }
};
const write = (key: string) => {
  try {
    localStorage.setItem(key, "1");
  } catch {}
};

/** Has the traveler ever opened "Personalizar" on this device? (the dot on the button until then). */
export function usePersonalizeUsed(open: boolean): boolean {
  const [used, setUsed] = useState(true);
  useEffect(() => setUsed(read(USED_KEY) !== null), []);
  useEffect(() => {
    if (open) {
      write(USED_KEY);
      setUsed(true);
    }
  }, [open]);
  return used;
}

/**
 * The owl points at "Personalizar" the first time an itinerary is built on this device (04/12/2026, product
 * + UX): a small balloon above the button, never over Dia 1. It leaves on a tap, on scroll, after 8 s or when
 * the panel opens.
 */
export function PersonalizeTip({ open, destino }: { open: boolean; destino: string }) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  /** Opens toward the side with room: the button sits at the left on phones and at the right on desktop. */
  const [side, setSide] = useState<"left" | "right">("right");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const anchor = ref.current?.parentElement?.getBoundingClientRect();
    if (anchor) setSide(anchor.right < 320 ? "left" : "right");
  }, [show]);
  useEffect(() => {
    // The first-visit tour (RoteiroTour) explains Personalizar: the balloon waits until the tour was seen.
    if (read(SEEN_KEY) !== null || read(TOUR_KEY) === null) return;
    write(SEEN_KEY);
    setShow(true);
    track("dica", destino, "personalizar");
    const startY = window.scrollY;
    const onScroll = () => Math.abs(window.scrollY - startY) > 80 && setShow(false);
    const timer = window.setTimeout(() => setShow(false), HIDE_AFTER_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [destino]);
  useEffect(() => {
    if (open) setShow(false);
  }, [open]);
  if (!show) return null;
  return (
    <div ref={ref} className={s.tuneTip} data-side={side} role="status">
      <Mascot mood="happy" size={28} />
      <span>{t.tune.tip}</span>
      <button type="button" className={s.tuneTipClose} aria-label={t.tune.tipClose} onClick={() => setShow(false)}>
        ×
      </button>
    </div>
  );
}
