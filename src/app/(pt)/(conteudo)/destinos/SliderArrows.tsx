"use client";

import { useEffect, useState, type ReactNode } from "react";
import s from "../../(app)/prototipo.module.css";

/**
 * Prev/next arrows of a guide slider (06/12/2026, tech lead): progressive enhancement only. The list is plain
 * server HTML that scrolls by touch, trackpad or Tab; the arrows help a mouse without a horizontal wheel.
 * Shown by CSS only on fine pointers, and only while the list actually overflows. No library.
 */
export function SliderArrows({ target, prevLabel, nextLabel, icon }: { target: string; prevLabel: string; nextLabel: string; icon: ReactNode }) {
  // Rendered on the server already (no layout shift when the island wakes up): "next" on, "prev" off. After
  // mounting, the real state; with nothing to scroll the arrows hide.
  const [state, setState] = useState<{ prev: boolean; next: boolean }>({ prev: false, next: true });

  useEffect(() => {
    const el = document.getElementById(target);
    if (!el) return;
    const update = () => setState({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [target]);

  const go = (dir: 1 | -1) => {
    const el = document.getElementById(target);
    if (!el) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A full view: with a mouse the cards fill it exactly (CSS), so the next page starts on a whole card.
    el.scrollBy({ left: dir * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  };
  return (
    <span className={s.sliderArrows} hidden={!state.prev && !state.next}>
      <button type="button" className={s.sliderArrow} aria-label={prevLabel} aria-controls={target} disabled={!state.prev} onClick={() => go(-1)}>
        <span className={s.sliderArrowPrev}>{icon}</span>
      </button>
      <button type="button" className={s.sliderArrow} aria-label={nextLabel} aria-controls={target} disabled={!state.next} onClick={() => go(1)}>
        {icon}
      </button>
    </span>
  );
}
