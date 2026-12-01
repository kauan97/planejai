/**
 * Weather FORECAST for the trip dates (Open-Meteo, free, no key). Only for dates within the
 * forecast horizon; beyond it the itinerary shows the historical climate, labeled as such.
 * Called from the browser (decision of 09/11/2026): no Worker CPU per itinerary. Open-Meteo allows
 * cross-origin requests; the traveler's browser talks to it like to any map or font provider.
 */
import type { Lang } from "../i18n/lang";
import { textOf } from "./text";

export const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
export const FORECAST_DAYS = 16;
const TIMEOUT_MS = 2500;

/** `summary` is in Portuguese; screens in other languages use `weatherSummary(code, lang)`. */
export type DayForecast = { date: string; temp_max_c: number; temp_min_c: number; rain_chance: number | null; precipitation_mm: number; summary: string; code: number | null };
export type Forecast = { days: Map<string, DayForecast>; fetchedAt: string; url: string };

type ForecastResponse = {
  daily?: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_probability_max: (number | null)[];
    precipitation_sum: (number | null)[];
    weather_code: (number | null)[];
  };
};

export function forecastUrl(at: { lat: number; lng: number }, timezone: string): string {
  return `${FORECAST_URL}?${new URLSearchParams({
    latitude: String(at.lat),
    longitude: String(at.lng),
    daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,weather_code",
    timezone,
    forecast_days: String(FORECAST_DAYS),
  })}`;
}

/** WMO weather codes, grouped. */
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

export function parseForecast(response: ForecastResponse): Map<string, DayForecast> {
  const days = new Map<string, DayForecast>();
  const d = response.daily;
  if (!d) return days;
  d.time.forEach((date, i) => {
    const max = d.temperature_2m_max[i];
    const min = d.temperature_2m_min[i];
    if (max === null || max === undefined || min === null || min === undefined) return;
    const chance = d.precipitation_probability_max[i];
    days.set(date, {
      date,
      temp_max_c: Math.round(max),
      temp_min_c: Math.round(min),
      rain_chance: chance === null || chance === undefined ? null : chance / 100,
      precipitation_mm: Math.round((d.precipitation_sum[i] ?? 0) * 10) / 10,
      summary: weatherSummary(d.weather_code[i] ?? null),
      code: d.weather_code[i] ?? null,
    });
  });
  return days;
}

/** Whether any trip date falls inside the forecast horizon (today counts as day 1). */
export function withinHorizon(dates: string[], today: string): boolean {
  const horizon = new Date(Date.parse(`${today}T12:00:00Z`) + (FORECAST_DAYS - 1) * 864e5).toISOString().slice(0, 10);
  return dates.some((d) => d >= today && d <= horizon);
}

/**
 * null when out of horizon or when the API fails: the page then shows only the historical climate.
 * Coordinates are rounded to ~1 km so nearby trips share the browser's HTTP cache.
 */
export async function fetchForecast(at: { lat: number; lng: number }, timezone: string, dates: string[], today: string): Promise<Forecast | null> {
  if (!withinHorizon(dates, today)) return null;
  const url = forecastUrl({ lat: Math.round(at.lat * 100) / 100, lng: Math.round(at.lng * 100) / 100 }, timezone);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const days = parseForecast((await res.json()) as ForecastResponse);
    return days.size ? { days, fetchedAt: res.headers.get("date") ?? new Date().toUTCString(), url } : null;
  } catch {
    return null;
  }
}
