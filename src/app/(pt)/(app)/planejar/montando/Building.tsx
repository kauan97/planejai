"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { DestinationId } from "@/data/destinations";
import { prefetchDestination } from "@/prototype/load-client";
import s from "../../prototipo.module.css";

export type BuildStep = { icon: ReactNode; text: string };

/** The waiting moment. Each step names something the engine actually does with real data. */
export function Building({ steps, next, guide, done, spinner, destino, labels }: { steps: BuildStep[]; next: string; guide: ReactNode; done: ReactNode; spinner: ReactNode; destino: DestinationId; labels: { done: string; active: string } }) {
  const router = useRouter();
  const [active, setActive] = useState(0);

  useEffect(() => {
    router.prefetch(next);
    // The itinerary computes the trip in the browser: download the destination data while the
    // animation runs, so the itinerary opens with everything already here.
    prefetchDestination(destino);
  }, [next, router, destino]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(
      () => (active >= steps.length ? router.replace(next, { transitionTypes: ["forward"] }) : setActive(active + 1)),
      reduced ? 200 : 620,
    );
    return () => clearTimeout(timer);
  }, [active, next, router, steps.length]);

  return (
    <div className={s.building}>
      {guide}
      <div className={s.buildBar} aria-hidden>
        <span style={{ width: `${(Math.min(active, steps.length) / steps.length) * 100}%` }} />
      </div>
      {/* Progress said per step (the icon is decorative); the owl's line is the one live status. */}
      <ol className={s.stack} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {steps.map((step, i) => {
          const state = i < active ? "done" : i === active ? "active" : "todo";
          return (
            <li key={i} className={s.buildStep} data-state={state}>
              <span className={s.buildIcon} aria-hidden>
                {state === "done" ? done : state === "active" ? spinner : step.icon}
              </span>
              <span>{step.text}</span>
              {state !== "todo" && <span className={s.srOnly}>{state === "done" ? labels.done : labels.active}</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
