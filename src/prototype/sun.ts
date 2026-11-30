/**
 * Sunset time from the NOAA solar equations (no API, accurate to ~1-2 minutes at these latitudes).
 * Brazil has no daylight saving time since 2019, so Florianópolis is UTC-3 all year.
 */
const rad = Math.PI / 180;

export function sunsetMinutesUtc(date: string, lat: number, lng: number): number {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const start = Date.UTC(y, 0, 1);
  const dayOfYear = Math.floor((Date.UTC(y, m - 1, d) - start) / 86_400_000) + 1;
  const daysInYear = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
  const g = ((2 * Math.PI) / daysInYear) * (dayOfYear - 1);

  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);

  const cosHa = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  const ha = Math.acos(Math.min(1, Math.max(-1, cosHa))) / rad;
  return 720 - 4 * (lng - ha) - eqTime;
}

/** "HH:MM" in local time (offset in hours, -3 for Brasília time). */
export function sunsetLocal(date: string, lat: number, lng: number, offsetHours = -3): string {
  const minutes = Math.round(sunsetMinutesUtc(date, lat, lng) + offsetHours * 60 + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
