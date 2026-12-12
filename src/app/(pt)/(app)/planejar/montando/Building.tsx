"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { DestinationId } from "@/data/destinations";
import { loadDestinationClient } from "@/prototype/load-client";
import { loadedData } from "@/prototype/registry";
import s from "../../prototipo.module.css";

export type BuildStep = { icon: ReactNode; text: string };

/** One line of the list per stretch of the route; then the pin drops and the screen moves on. */
const STEP_MS = 550;
const STEP_CACHED_MS = 340;
const PIN_MS = 420;
/** The map gets at least 3 s on screen (tech lead, 12/12/2026): the steps stretch to fill it, cached or not. */
const MIN_TOTAL_MS = 3000;

/**
 * The waiting moment (08/12/2026, new screen chosen by the tech lead): the route map on top, a short title, and at
 * most three lines with real data of this trip. Each line lights up with a stretch of the route. It never leaves before
 * the destination data is here (the itinerary computes in the browser). One live status line for screen readers.
 * 12/12/2026: at least MIN_TOTAL_MS (3 s), the lines paced to fill it; reduced motion keeps the short version.
 */
export function Building({
  steps,
  next,
  destinos,
  map,
  head,
  done,
  spinner,
}: {
  steps: BuildStep[];
  next: string;
  destinos: DestinationId[];
  map: (stage: number, total: number) => ReactNode;
  head: ReactNode;
  done: ReactNode;
  spinner: ReactNode;
}) {
  const router = useRouter();
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const [cached] = useState(() => destinos.every((id) => Boolean(loadedData(id))));
  const started = useRef(0);

  useEffect(() => {
    router.prefetch(next);
    let live = true;
    Promise.all(destinos.map((id) => loadDestinationClient(id)))
      .catch(() => {}) // the itinerary shows the failure and the retry
      .finally(() => live && setReady(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, router, destinos.join(",")]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!started.current) started.current = performance.now();
    if (active < steps.length) {
      const stepMs = Math.max(cached ? STEP_CACHED_MS : STEP_MS, (MIN_TOTAL_MS - PIN_MS) / Math.max(1, steps.length));
      const timer = setTimeout(() => setActive(active + 1), reduced ? 200 : stepMs);
      return () => clearTimeout(timer);
    }
    if (!ready) return;
    const left = MIN_TOTAL_MS - (performance.now() - started.current);
    const timer = setTimeout(() => router.replace(next, { transitionTypes: ["forward"] }), reduced ? 150 : Math.max(PIN_MS, left));
    return () => clearTimeout(timer);
  }, [active, ready, cached, next, router, steps.length]);

  const current = steps[Math.min(active, steps.length - 1)]!;
  return (
    <div className={`${s.card} ${s.building}`}>
      {map(active, steps.length)}
      {head}
      <ol className={s.buildList} aria-hidden>
        {steps.map((step, i) => {
          const state = i < active ? "done" : i === active ? "active" : "todo";
          return (
            <li key={i} className={s.buildStep} data-state={state}>
              <span className={s.buildIcon}>{state === "done" ? done : state === "active" ? spinner : step.icon}</span>
              <span>{step.text}</span>
            </li>
          );
        })}
      </ol>
      <p className={s.srOnly} role="status" aria-live="polite">
        {current.text}
      </p>
    </div>
  );
}
