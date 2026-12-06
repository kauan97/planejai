"use client";

import { createContext } from "react";
import type { GuideLinks, TripTopic } from "@/content/pages";
import { easter } from "@/prototype/dates";

/** Guide links per destination, built on the server (guideLinks) and read by the summary and the "⋯" menus. */
export const GuidesContext = createContext<GuideLinks>({});

type TripLike = { criancas: number[] };
type DayLike = { date: string; rainChance: number | null };

/** Friday before Carnival to Ash Wednesday (Easter − 51 to − 46 days). */
function inCarnival(date: string): boolean {
  const e = Date.parse(`${easter(Number(date.slice(0, 4)))}T12:00:00Z`);
  const d = Date.parse(`${date}T12:00:00Z`);
  const days = Math.round((e - d) / 86_400_000);
  return days >= 46 && days <= 51;
}

/**
 * "Guias para a sua viagem" (tech lead, 06/12/2026): up to 2 guides of the city that answer this trip, by rule,
 * after the city guide: Carnival in the dates, kids, January or winter, a rainy month. Only guides that exist.
 */
export function tripGuides(
  trip: TripLike,
  days: DayLike[],
  climate: { rainy_days: number } | null,
  byTopic: GuideLinks[string]["byTopic"] | undefined,
): { href: string; label: string }[] {
  if (!byTopic) return [];
  const months = new Set(days.map((d) => Number(d.date.slice(5, 7))));
  const wanted: TripTopic[] = [];
  if (days.some((d) => inCarnival(d.date))) wanted.push("carnival");
  if (trip.criancas.length) wanted.push("kids");
  if (months.has(1)) wanted.push("january");
  if ([6, 7, 8].some((m) => months.has(m))) wanted.push("winter");
  if ((climate?.rainy_days ?? 0) >= 12 || days.some((d) => (d.rainChance ?? 0) >= 0.5)) wanted.push("rain");
  return wanted.flatMap((t) => (byTopic[t] ? [byTopic[t]!] : [])).slice(0, 2);
}
