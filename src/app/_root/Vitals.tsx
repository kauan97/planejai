"use client";

import { useReportWebVitals } from "next/web-vitals";
import { isInternal } from "@/app/(pt)/(app)/_ui/track";

/**
 * Core Web Vitals in the field (16/12/2026): LCP, INP, CLS and TTFB of each page load, measured on the person's device
 * with the web-vitals copy that ships inside Next (no new dependency, ~3.5 KB gzip), and sent once per metric to
 * /api/vitais. Only the value, the path (turned into a page type by the server) and phone or computer. The internal
 * devices (`?interno=1`) are not counted. Soft navigations are skipped: the numbers are those of a full page load.
 */
const COUNTED = new Set(["LCP", "INP", "CLS", "TTFB"]);

/** Share of page loads measured; lower it if the free Worker or D1 quota ever gets close. */
export const VITALS_SAMPLE = 1;

const sampled = typeof window !== "undefined" && Math.random() < VITALS_SAMPLE;

export function sendVital(metric: { name: string; value: number; navigationType?: string }): void {
  if (!sampled || !COUNTED.has(metric.name) || metric.navigationType === "soft-navigation") return;
  if (!navigator.sendBeacon || isInternal()) return;
  const device = matchMedia("(pointer: coarse)").matches ? "celular" : "computador";
  const value = metric.name === "CLS" ? Math.round(metric.value * 1000) / 1000 : Math.round(metric.value);
  const body = JSON.stringify({ m: metric.name, v: value, p: location.pathname, d: device });
  try {
    navigator.sendBeacon("/api/vitais", new Blob([body], { type: "text/plain" }));
  } catch {}
}

export function Vitals(): null {
  useReportWebVitals(sendVital);
  return null;
}
