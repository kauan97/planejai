"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import s from "../toolStyles";

type Face = "front" | "back";

/**
 * Two faces in one place, turned like a flash card ("Personalizar": the itinerary on the front, the
 * preferences on the back). Only the face in use is in the page (the other is `hidden`, so it is out of
 * the tab order and of the layout): nothing below jumps when it opens.
 *
 * While turning, both faces are rendered and the card is clipped to what fits on screen, so a long
 * itinerary turns like a card and not like a tower. Transforms exist only during the turn (a transform
 * would break `position: sticky` inside the days). With reduced motion, the faces just swap.
 */
export function FlipCard({
  flipped,
  front,
  back,
  onTurned,
}: {
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  onTurned?: (face: Face) => void;
}) {
  const target: Face = flipped ? "back" : "front";
  const ref = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Face>(target);
  const [turning, setTurning] = useState<Face | null>(null);
  const [height, setHeight] = useState<number | null>(null);

  // Start a turn when the requested face changes.
  useLayoutEffect(() => {
    if (target === shown || turning === target) return;
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      // After the commit: the new face is not in the page yet, and the caller moves the focus into it.
      requestAnimationFrame(() => onTurned?.(target));
      return;
    }
    // The card's top must be on screen for the turn to be seen: bring it up first (no animation).
    const top = el.getBoundingClientRect().top;
    if (top < 64 || top > window.innerHeight * 0.6)
      window.scrollTo({ top: window.scrollY + top - 88, behavior: "instant" });
    setTurning(target);
  }, [target, shown, turning, onTurned]);

  // Both faces are now rendered: clip the card to the visible part (never shorter than the back face).
  useLayoutEffect(() => {
    if (!turning || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const onScreen = window.innerHeight - Math.max(rect.top, 0);
    const backHeight = backRef.current?.offsetHeight ?? 0;
    setHeight(Math.max(backHeight, Math.min(rect.height, onScreen)));
  }, [turning]);

  const settle = () => {
    if (!turning) return;
    const face = turning;
    setShown(face);
    setTurning(null);
    setHeight(null);
    onTurned?.(face);
  };

  const showFront = turning !== null || shown === "front";
  const showBack = turning !== null || shown === "back";
  return (
    <div
      ref={ref}
      className={`${s.flip} ${turning ? s.flipTurning : ""}`}
      style={height ? { height } : undefined}
    >
      <div
        className={`${s.flipInner} ${turning === "back" ? s.flipToBack : turning === "front" ? s.flipToFront : ""}`}
        onAnimationEnd={(e) => e.target === e.currentTarget && settle()}
      >
        <div className={s.flipFront} hidden={!showFront}>
          {front}
        </div>
        <div ref={backRef} className={s.flipBack} hidden={!showBack}>
          {back}
        </div>
      </div>
    </div>
  );
}
