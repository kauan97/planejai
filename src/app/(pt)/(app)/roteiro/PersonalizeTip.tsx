"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/i18n/context";
import { Mascot } from "../_ui/Mascot";
import { arrivedWithPass, track } from "../_ui/track";
import s from "../toolStyles";
import { TOUR_KEY } from "./RoteiroTour";

/** Seen once per device. (The dot on the button follows the answers in the card: TuneToggle.) */
const SEEN_KEY = "planejai:dica-personalizar";
const HIDE_AFTER_MS = 12_000;
/** The page stopped: the glide back to the top after "Pular" passes by the days, and that is not reading them. */
const SETTLED_MS = 150;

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

/** Day 1 was read: its end went past the middle of the window. Hidden (map view, Personalizar) never counts. */
const readDayOne = () => {
  const day = document.getElementById("dia-1")?.getBoundingClientRect();
  return Boolean(day && day.height > 0 && day.bottom < window.innerHeight / 2);
};

/**
 * The owl offers "Personalizar" once per device, above the bottom bar, after day 1 was read (27/12/2026: at the top
 * it left with the first scroll, and who skipped the tour never saw it). It waits for the first-visit tour, which
 * explains the same. It leaves on a tap, after 12 s, one screen further or when the panel opens; opening the panel counts as seen.
 */
export function PersonalizeTip({
  open,
  busy,
  destino,
  onOpen,
}: {
  /** Personalizar is open. */
  open: boolean;
  /** The tour is on screen. */
  busy: boolean;
  destino: string;
  onOpen: () => void;
}) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  /** The time stops while the finger, the mouse or the focus is on it. */
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (open) {
      write(SEEN_KEY);
      setShow(false);
      return;
    }
    // Who came from "Abrir no Chrome" came for the PDF: one offer at a time.
    if (busy || read(SEEN_KEY) !== null || arrivedWithPass()) return;
    let timer = 0;
    const check = () => {
      // Read now, not on mount: the tour may have been skipped a moment ago. A toast on screen goes first.
      if (read(TOUR_KEY) === null || !readDayOne() || document.querySelector(`.${s.swapToast}`)) return;
      window.removeEventListener("scroll", onScroll);
      if (read(SEEN_KEY) !== null) return;
      write(SEEN_KEY);
      setShow(true);
      track("dica", destino, "personalizar");
    };
    // On a slow phone one frame of the glide takes longer than SETTLED_MS: only two frames without a scroll event mean
    // the page stopped (28/12/2026: the tip fired on the way to the top and was spent).
    let frame = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      timer = window.setTimeout(() => {
        frame = window.requestAnimationFrame(() => {
          frame = window.requestAnimationFrame(check);
        });
      }, SETTLED_MS);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [open, busy, destino]);
  useEffect(() => {
    if (!show || held) return;
    const timer = window.setTimeout(() => setShow(false), HIDE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [show, held]);
  // Scrolled on by a whole screen: the offer was ignored.
  useEffect(() => {
    if (!show) return;
    const from = window.scrollY;
    const onScroll = () => {
      if (Math.abs(window.scrollY - from) > window.innerHeight) setShow(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [show]);
  const visible = show && !busy;
  return (
    <div
      className={visible ? s.tuneTip : s.srOnly}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {visible && <Mascot mood="happy" size={28} />}
      {/* Always on the page: screen readers only announce text that enters a region they already know. */}
      <span role="status">{visible ? t.tune.tip : ""}</span>
      {visible && (
        <>
          <button type="button" className={s.tuneTipOpen} onClick={onOpen}>
            {t.tune.label}
          </button>
          <button type="button" className={s.tuneTipClose} aria-label={t.tune.tipClose} onClick={() => setShow(false)}>
            ×
          </button>
        </>
      )}
    </div>
  );
}
