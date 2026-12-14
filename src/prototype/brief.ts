/**
 * The trip in a few lines (PDF review, 07/12/2026: 9 of 11 travelers missed what they asked for, with no word on
 * why). Why this destination and these dates, and what each ask became: on which days, or that it did not fit.
 * Only from the trip and the itinerary: no new fact, nothing invented.
 */
import { DESTINATIONS } from "../data/destinations";
import { nationalHolidays } from "./dates";
import type { Itinerary, Stop } from "./engine";
import type { TripParams } from "./params";
import { cityReason } from "./choose-destination";
import { recommendDestination } from "./recommend";
import { textOf } from "./text";

export type BriefAsk = { text: string; ok: boolean };
export type TripBrief = { why: string[]; asks: BriefAsk[] };

const isNature = (s: Stop) =>
  s.role === "trail" || s.place.kind === "trail" || s.place.tags.waterway === "waterfall" || s.place.tags.natural === "peak" || s.place.tags.tourism === "viewpoint";
/** "Natureza" as the quiz means it: trails, waterfalls, peaks and viewpoints, and also beaches and parks. */
const isOutdoors = (s: Stop) => isNature(s) || s.place.kind === "beach" || s.place.tags.leisure === "park" || s.place.tags.leisure === "nature_reserve";

export function tripBrief(t: TripParams, it: Itinerary): TripBrief {
  const T = textOf(t.lang);
  const B = T.brief;
  const days = it.days;
  const dd = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  const list = (ns: number[]) => (ns.length > 1 ? `${ns.slice(0, -1).join(", ")}${B.and}${ns.at(-1)}` : `${ns[0]}`);
  const daysWith = (test: (s: Stop) => boolean) => days.filter((d) => d.stops.some(test)).map((d) => d.number);

  const why: string[] = [];
  if (t.destino === "auto") {
    const pick = recommendDestination(t);
    why.push(B.whyDestination(DESTINATIONS[pick.id]?.shortName ?? pick.id, pick.reason));
  } else if (t.rec) why.push(B.whyDestination(DESTINATIONS[t.destino].shortName, cityReason(t, t.destino)));
  let holiday = false;
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  if (first && last) {
    const years = new Set([first.slice(0, 4), last.slice(0, 4)]);
    const holidays = [...years].flatMap((y) => nationalHolidays(Number(y))).filter((h) => h.date >= first && h.date <= last);
    const seen = new Set<string>();
    for (const h of holidays) if (!seen.has(h.name)) seen.add(h.name), (holiday = true), why.push(B.holiday(h.name, dd(h.date), h.optional));
  }
  // Dates picked from the month alone: the reasons of that pick (weekdays, rain, peaks), when no holiday says it already.
  if (it.dateChoice && !holiday) why.push(...it.dateChoice.reasons.slice(0, 2));
  if (t.sol && it.climate) why.push(B.sun(T.months[it.climate.month - 1] ?? "", Math.round(it.climate.rainy_days)));

  const asks: BriefAsk[] = [];
  const ask = (label: string, found: number[]) => asks.push(found.length ? { text: B.covered(label, B.days(list(found))), ok: true } : { text: B.missing(label), ok: false });
  if (t.lugares.includes("beach_quiet")) ask(B.labels.beach_quiet, daysWith((s) => s.place.kind === "beach"));
  if (t.lugares.includes("beach_lively")) ask(B.labels.beach_lively, daysWith((s) => s.place.kind === "beach"));
  // Trails, waterfalls, viewpoints and parks first; beaches only count when there is none (the "dias 1 a 5" inflation).
  if (t.lugares.includes("nature")) {
    const wild = daysWith((s) => isNature(s) || s.place.tags.leisure === "park" || s.place.tags.leisure === "nature_reserve");
    ask(B.labels.nature, wild.length ? wild : daysWith(isOutdoors));
  }
  if (t.lugares.includes("culture")) ask(B.labels.culture, daysWith((s) => s.role === "culture" && !isNature(s)));
  if (t.noite.includes("party")) ask(B.labels.party, daysWith((s) => s.place.tags["roteirosc:experience"] === "nightclub"));
  if (t.noite.includes("sunset_drinks")) ask(B.labels.sunset_drinks, daysWith((s) => s.role === "sunset"));
  if (t.noite.includes("live_music")) asks.push({ text: B.liveMusic, ok: false });
  if (t.ocasiao === "proposal") ask(B.labels.proposal, daysWith((s) => s.role === "sunset" && s.why.some((w) => w === T.why.proposal)));
  const experience = { brewery: "brewery", colonial_cafe: "teatime", winery: "winery" } as const;
  for (const kind of t.inclui)
    ask(B.labels[kind], daysWith((s) => (kind === "boat" || kind === "adventure" || kind === "guided_tour" ? s.place.tags["roteirosc:tour"] === kind : s.role === experience[kind])));
  if (t.mobilidade) asks.push({ text: B.mobility, ok: true });
  if (t.gest) asks.push({ text: B.gest, ok: true });
  return { why, asks };
}
