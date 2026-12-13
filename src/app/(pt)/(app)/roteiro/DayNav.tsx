"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";

/** `color`: the day's color on the map, repeated here so list and map read as one. */
/** `city`: combined trip, said on the first chip of each city (and "→ city" on the moving day); `groupStart` adds a separator. */
export type DayNavItem = {
  id: string;
  label: string;
  sub?: string;
  color?: string;
  city?: string;
  groupStart?: boolean;
};

/**
 * Jump links for the itinerary with a light scroll-spy: the section in view is marked
 * (aria-current) and its chip is scrolled into the middle of the bar.
 */
/** `paused`: Personalizar is open, so the sections it points to are not on the page. */
export function DayNav({ items, paused = false }: { items: DayNavItem[]; paused?: boolean }) {
  const [active, setActive] = useState(items[0]?.id ?? "");
  const nav = useRef<HTMLElement>(null);
  const { t } = useI18n();

  useEffect(() => {
    const sections = items
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => el !== null);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (visible) setActive(visible.target.id);
      },
      // A section counts as "current" while it crosses the upper third of the screen.
      { rootMargin: "-20% 0px -65% 0px" },
    );
    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items, paused]);

  useEffect(() => {
    const chip = nav.current?.querySelector<HTMLElement>(
      `[data-id="${active}"]`,
    );
    const bar = nav.current;
    if (!chip || !bar || bar.scrollWidth <= bar.clientWidth) return;
    bar.scrollTo({
      left: chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2,
      behavior: "smooth",
    });
  }, [active]);

  return (
    <nav ref={nav} className={s.dayNav} inert={paused} aria-label={t.dayNav.aria}>
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          data-id={item.id}
          data-group-start={item.groupStart || undefined}
          aria-current={active === item.id ? "location" : undefined}
        >
          <span className={s.dayNavLabel}>
            {item.color && (
              <span
                className={s.dayDot}
                style={{ background: item.color }}
                aria-hidden
              />
            )}
            {item.label}
          </span>
          {item.city && <small className={s.dayNavCity}>{item.city}</small>}
          {item.sub && <small>{item.sub}</small>}
        </a>
      ))}
    </nav>
  );
}
