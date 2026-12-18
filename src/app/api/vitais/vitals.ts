import { fromThisSite } from "../evento/event";

/**
 * Core Web Vitals in the field (16/12/2026): one beacon per metric from `Vitals.tsx`, stored as a daily histogram
 * (migration 0007). The value becomes a bucket here, the path becomes a page type: nothing about the person or the
 * exact page is kept. Read with `npm run metrics` (p75 and share of "good" per page type and device).
 */
export const VITAL_METRICS = ["LCP", "INP", "CLS", "TTFB"] as const;
export type VitalMetric = (typeof VITAL_METRICS)[number];

export const DEVICES = ["celular", "computador"] as const;
export type Device = (typeof DEVICES)[number];

/**
 * Upper bounds of each bucket. Google's "good" limit (LCP 2500, INP 200, CLS 0.1, TTFB 800) and our targets (LCP 2000,
 * CLS 0.05) are bounds, so the share of "good" and the p75 against the target come out exact.
 */
export const BUCKETS: Record<VitalMetric, readonly number[]> = {
  LCP: [1000, 1500, 2000, 2500, 3000, 4000, 6000, 10000],
  INP: [50, 100, 150, 200, 300, 500, 1000],
  CLS: [0.01, 0.05, 0.1, 0.15, 0.25, 0.5],
  TTFB: [200, 400, 800, 1200, 1800, 3000],
};

/** Google's "good" limit per metric (same values as web-vitals' thresholds). */
export const GOOD: Record<VitalMetric, number> = { LCP: 2500, INP: 200, CLS: 0.1, TTFB: 800 };

/** Stored bound of the last, open bucket ("above the last bound"). */
export const OVERFLOW = 1e9;

/** Values beyond these are broken measurements, not slow pages: dropped. */
const MAX: Record<VitalMetric, number> = { LCP: 120_000, INP: 60_000, CLS: 50, TTFB: 120_000 };

export function bucketOf(metric: VitalMetric, value: number): number {
  return BUCKETS[metric].find((bound) => value <= bound) ?? OVERFLOW;
}

/** Page type of a path (the language prefix is dropped): few rows, and never a path with a query or a slug. */
export function pageOf(path: string): string {
  const parts = path.split("?")[0]!.split("/").filter(Boolean);
  if (parts[0] === "es") parts.shift();
  const [first, second, third] = parts;
  if (!first) return "home";
  if (first === "planejar") return "planejar";
  if (first === "roteiro" || first === "r") return "roteiro";
  if (first === "destinos") return third ? "guia" : second ? "hub" : "destinos";
  return "outra";
}

export const VITALS_UPSERT =
  "INSERT INTO vitals (day, metric, page, device, upto, n) VALUES (?1, ?2, ?3, ?4, ?5, 1) ON CONFLICT (day, metric, page, device, upto) DO UPDATE SET n = n + 1";

/** Rows older than 13 months go (privacy page); run on ~1% of writes instead of a cron job. */
export const VITALS_PRUNE = "DELETE FROM vitals WHERE day < date('now', '-13 months')";

/** The measurement as stored, or null when it is not a valid beacon from this site. */
export function readVital(body: unknown, headers: Headers, siteHost: string): { metric: VitalMetric; page: string; device: Device; upto: number } | null {
  if (!fromThisSite(headers, siteHost)) return null;
  if (!body || typeof body !== "object") return null;
  const { m, v, p, d } = body as Record<string, unknown>;
  if (!VITAL_METRICS.includes(m as VitalMetric)) return null;
  const metric = m as VitalMetric;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > MAX[metric]) return null;
  if (typeof p !== "string" || !p.startsWith("/") || p.length > 300) return null;
  if (!DEVICES.includes(d as Device)) return null;
  return { metric, page: pageOf(p), device: d as Device, upto: bucketOf(metric, v) };
}
