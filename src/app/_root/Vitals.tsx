"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";
import { isInternal } from "@/app/(pt)/(app)/_ui/track";

/**
 * Core Web Vitals in the field (16/12/2026): LCP, INP, CLS and TTFB of each page load, measured on the person's device
 * with the web-vitals copy that ships inside Next (no new dependency, ~3.5 KB gzip), and sent once per metric to
 * /api/vitais. Only the value, the path (turned into a page type by the server) and phone or computer. The internal
 * devices (`?interno=1`) are not counted. Soft navigations are skipped: the numbers are those of a full page load.
 *
 * Which page (21/12/2026): Next's web-vitals keeps one INP for the whole tab and sends it when the tab is hidden, so
 * `location.pathname` at that moment named the page where the person left, not where the slow tap happened (a slow tap
 * on the itinerary showed up as "hub"). LCP, CLS and TTFB belong to the landing page; INP goes to the page that was on
 * screen when its interaction started (`pathAt`).
 */
const COUNTED = new Set(["LCP", "INP", "CLS", "TTFB"]);

/** Share of page loads measured; lower it if the free Worker or D1 quota ever gets close. */
export const VITALS_SAMPLE = 1;

const sampled = typeof window !== "undefined" && Math.random() < VITALS_SAMPLE;

/** Pages seen in this tab, with when each started (performance.now()); the first one is the landing page. */
const visits: { at: number; path: string }[] = typeof window === "undefined" ? [] : [{ at: 0, path: location.pathname }];

export function notePath(path: string, at: number, list = visits): void {
  if (list.at(-1)?.path !== path) list.push({ at, path });
}

/** The page on screen at `time` (ms since the load); the landing page when unknown. */
export function pathAt(time: number | undefined, list = visits): string | undefined {
  if (!list.length) return undefined;
  if (time === undefined) return list[0]!.path;
  let path = list[0]!.path;
  for (const v of list) if (v.at <= time) path = v.path;
  return path;
}

type Metric = { name: string; value: number; navigationType?: string; entries?: { startTime: number }[] };

export function sendVital(metric: Metric): void {
  if (!sampled || !COUNTED.has(metric.name) || metric.navigationType === "soft-navigation") return;
  if (!navigator.sendBeacon || isInternal()) return;
  const device = matchMedia("(pointer: coarse)").matches ? "celular" : "computador";
  const value = metric.name === "CLS" ? Math.round(metric.value * 1000) / 1000 : Math.round(metric.value);
  const at = metric.name === "INP" ? metric.entries?.[0]?.startTime : undefined;
  const body = JSON.stringify({ m: metric.name, v: value, p: pathAt(at) ?? location.pathname, d: device });
  try {
    navigator.sendBeacon("/api/vitais", new Blob([body], { type: "text/plain" }));
  } catch {}
}

export function Vitals(): null {
  const pathname = usePathname();
  useEffect(() => notePath(pathname, performance.now()), [pathname]);
  useReportWebVitals(sendVital);
  return null;
}
