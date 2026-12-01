/**
 * Weather FORECAST for the trip dates, and the official warnings for the destination.
 *
 * Sources (decided 01/12/2026: free and allowed for commercial use, unlike Open-Meteo's free API):
 * - MET Norway Locationforecast 2.0 (CC BY 4.0; ECMWF outside Scandinavia), about 9–10 days ahead;
 * - INMET active warnings (the official Brazilian warnings, CAP), matched by the IBGE code of the town.
 *
 * Both are fetched by our Worker route (/api/tempo), never by the browser: MET Norway asks for an
 * identifying User-Agent and caching, and the INMET list is ~400 KB for the whole country. The route
 * answers a small, cached JSON; beyond the horizon the itinerary shows the historical climate.
 */
import type { Lang } from "../i18n/lang";
import { textOf } from "./text";

export const FORECAST_ROUTE = "/api/tempo";
/** MET Norway's horizon is about 9–10 days; day 9 is the last one with full coverage. */
export const FORECAST_DAYS = 9;
const TIMEOUT_MS = 4000;

/** `summary` is in Portuguese; screens in other languages use `weatherSummary(code, lang)`. MET gives no rain probability. */
export type DayForecast = { date: string; temp_max_c: number; temp_min_c: number; rain_chance: number | null; precipitation_mm: number; summary: string; code: number | null };
/** An official INMET warning for the destination's town(s), local times ("2026-12-01 09:16"). */
export type WeatherAlert = { id: string; title: string; severity: string; color: string; from: string; to: string; risk: string };
export type Forecast = { days: Map<string, DayForecast>; alerts: WeatherAlert[]; fetchedAt: string };
/** What /api/tempo answers (JSON: days as an array). */
export type ForecastPayload = { days: DayForecast[]; alerts: WeatherAlert[]; fetchedAt: string };

/** WMO weather codes, grouped. MET symbols are mapped to the same codes (metSymbolCode). */
export function weatherSummary(code: number | null, lang: Lang = "pt"): string {
  const W = textOf(lang).weather;
  if (code === null) return W.none;
  if (code === 0) return W.clear;
  if (code <= 2) return W.fewClouds;
  if (code === 3) return W.cloudy;
  if (code <= 48) return W.fog;
  if (code <= 57) return W.drizzle;
  if (code <= 67 || (code >= 80 && code <= 82)) return W.rain;
  if (code <= 86) return W.snow;
  return W.storm;
}

/** MET Norway symbol ("lightrainshowers_day") → a WMO-like code, so one summary table serves both. */
export function metSymbolCode(symbol: string): number {
  const s = symbol.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return 95;
  if (s.includes("snow")) return s.startsWith("heavy") ? 75 : 71;
  if (s.includes("sleet")) return 67;
  if (s.includes("rain")) return s.startsWith("heavy") ? 65 : s.startsWith("light") ? 61 : s.includes("showers") ? 80 : 63;
  if (s === "fog") return 45;
  if (s === "cloudy") return 3;
  if (s === "partlycloudy") return 2;
  if (s === "fair") return 1;
  return 0; // clearsky
}

type MetEntry = {
  time: string;
  data: {
    instant: { details: { air_temperature?: number } };
    next_1_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
    next_6_hours?: { summary: { symbol_code: string }; details: { precipitation_amount?: number } };
  };
};
export type MetResponse = { properties: { timeseries: MetEntry[] } };

/** Local date and hour for a UTC instant (Brazil has no DST since 2019: a fixed offset is exact). */
function local(iso: string, offsetHours: number): { date: string; hour: number } {
  const d = new Date(Date.parse(iso) + offsetHours * 36e5);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

/**
 * Hourly/6-hourly MET series → one line per local day: min/max of the hourly temperature, rain summed
 * (hourly while there is hourly data, then the 6-hour blocks), and the worst daytime symbol (9h–18h).
 * Days without a full daytime are dropped (today late at night, the last partial day).
 */
export function parseMet(response: MetResponse, offsetHours = -3): Map<string, DayForecast> {
  const acc = new Map<string, { temps: number[]; mm: number; codes: number[]; hours: Set<number> }>();
  const series = response.properties?.timeseries ?? [];
  series.forEach((e, i) => {
    const { date, hour } = local(e.time, offsetHours);
    const a = acc.get(date) ?? { temps: [], mm: 0, codes: [], hours: new Set<number>() };
    acc.set(date, a);
    const t = e.data.instant.details.air_temperature;
    if (typeof t === "number") a.temps.push(t);
    a.hours.add(hour);
    const one = e.data.next_1_hours;
    const six = e.data.next_6_hours;
    // Rain: the hourly amount while the series is hourly; a 6-hour block only where the next entry is 6 h away.
    const next = series[i + 1];
    const step = next ? (Date.parse(next.time) - Date.parse(e.time)) / 36e5 : 1;
    if (one && step <= 1) a.mm += one.details.precipitation_amount ?? 0;
    else if (six && step >= 6) a.mm += six.details.precipitation_amount ?? 0;
    const symbol = (one ?? six)?.summary.symbol_code;
    if (symbol && hour >= 9 && hour <= 18) a.codes.push(metSymbolCode(symbol));
  });
  const days = new Map<string, DayForecast>();
  for (const [date, a] of acc) {
    if (!a.temps.length || !a.codes.length) continue;
    const code = a.codes.reduce((worst, c) => (severity(c) > severity(worst) ? c : worst));
    days.set(date, {
      date,
      temp_max_c: Math.round(Math.max(...a.temps)),
      temp_min_c: Math.round(Math.min(...a.temps)),
      rain_chance: null,
      precipitation_mm: Math.round(a.mm * 10) / 10,
      summary: weatherSummary(code),
      code,
    });
  }
  return days;
}

/** Showers (80–82) rank between light and moderate rain, not above heavy rain. */
const severity = (code: number) => (code >= 80 && code <= 82 ? 62 : code);

type InmetWarning = { id: number; codigo?: string; descricao: string; severidade: string; aviso_cor: string; inicio: string; fim: string; geocodes: string; riscos?: string[]; encerrado?: boolean };
export type InmetResponse = { hoje?: InmetWarning[]; futuro?: InmetWarning[] };

/** INMET's national list → the warnings for these towns (IBGE codes), still in force today or later. */
export function parseInmet(response: InmetResponse, ibge: readonly string[], today: string): WeatherAlert[] {
  const towns = new Set(ibge);
  const seen = new Set<string>();
  const out: WeatherAlert[] = [];
  for (const w of [...(response.hoje ?? []), ...(response.futuro ?? [])]) {
    if (w.encerrado || seen.has(String(w.id))) continue;
    if (!w.geocodes.split(",").some((c) => towns.has(c.trim()))) continue;
    if (w.fim.slice(0, 10) < today) continue;
    seen.add(String(w.id));
    out.push({ id: String(w.id), title: w.descricao, severity: w.severidade, color: w.aviso_cor, from: w.inicio, to: w.fim, risk: (w.riscos ?? [])[0] ?? "" });
  }
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

/** Warnings that touch one day (local dates). */
export const alertsOn = (alerts: WeatherAlert[], date: string) => alerts.filter((a) => a.from.slice(0, 10) <= date && a.to.slice(0, 10) >= date);

/** Whether any trip date falls inside the forecast horizon (today counts as day 1). */
export function withinHorizon(dates: string[], today: string): boolean {
  const horizon = new Date(Date.parse(`${today}T12:00:00Z`) + (FORECAST_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  return dates.some((d) => d >= today && d <= horizon);
}

/** The route URL: coordinates rounded to ~1 km so nearby trips share the cache. */
export function forecastUrl(destino: string, at: { lat: number; lng: number }): string {
  return `${FORECAST_ROUTE}?${new URLSearchParams({ destino, lat: (Math.round(at.lat * 100) / 100).toFixed(2), lng: (Math.round(at.lng * 100) / 100).toFixed(2) })}`;
}

/**
 * null when out of horizon or when the route fails: the page then shows only the historical climate.
 * Warnings follow the same horizon: INMET warns a few days ahead at most.
 */
export async function fetchForecast(destino: string, at: { lat: number; lng: number }, dates: string[], today: string): Promise<Forecast | null> {
  if (!withinHorizon(dates, today)) return null;
  try {
    const res = await fetch(forecastUrl(destino, at), { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const body = (await res.json()) as ForecastPayload;
    const days = new Map(body.days.map((d) => [d.date, d]));
    return days.size || body.alerts.length ? { days, alerts: body.alerts, fetchedAt: body.fetchedAt } : null;
  } catch {
    return null;
  }
}
