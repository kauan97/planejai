/**
 * Road peaks forecast by the concessionaire for a holiday (30/12/2026, reel 30 and tech lead): on these dates the
 * "Me recomende" of "Ida e volta" leaves after the peak instead of the generic "cedo" / "até umas 14h", which fall
 * inside it. Always after the peak, never before (travel-critic: no driving the morning after réveillon). Each
 * window is the source's forecast for both directions, said as "previsto", never as a fact; outside the dates
 * listed here nothing changes, so the file expires by itself.
 */
import { haversineKm } from "./cities";

type LatLng = { lat: number; lng: number };
export type PeakSource = { label: string; url: string; /** ISO date the source was read. */ checked: string };
export type RoadPeak = { from: string; to: string; source: PeakSource };

const ARTERIS: PeakSource = {
  label: "Arteris Litoral Sul, via Estradas.com.br",
  url: "https://estradas.com.br/reveillon-2027-rodovias-da-arteris-devem-receber-mais-de-52-milhoes-de-veiculos-ate-segunda-feira-4/",
  checked: "2026-12-30",
};

/** Arteris Litoral Sul (BR-101/SC from Palhoça up, BR-376/PR and BR-116/PR): "horários de maior movimento". */
const LITORAL_SUL: Record<string, { from: string; to: string }> = {
  "2026-12-30": { from: "05:00", to: "11:00" },
  "2026-12-31": { from: "01:00", to: "18:00" },
  "2027-01-01": { from: "09:00", to: "17:00" },
  "2027-01-02": { from: "06:00", to: "17:00" },
  "2027-01-03": { from: "00:00", to: "15:00" },
  "2027-01-04": { from: "06:00", to: "15:00" },
};

/** The concession's span, south to north: Palhoça (end of the SC stretch) to Curitiba. */
const SOUTH_LAT = -27.7;
const NORTH_LAT = -25.43;
/** A trip must ride at least ~30 km of it (latitude) for the forecast to say anything about it. */
const MIN_OVERLAP_DEG = 0.27;
/** Longer trips spend most of the road elsewhere: the corridor's hours do not decide when to leave home. */
export const MAX_PEAK_TRIP_MINUTES = 5 * 60;

/**
 * Whether a road trip between the two points rides the Litoral Sul corridor. A latitude overlap stands in for the
 * route (we keep no geometry): Florianópolis to Urubici (BR-282) or Porto Alegre to Florianópolis (BR-101 Sul,
 * another concession) stay out; Curitiba, Joinville or Blumenau to the coast, or Porto Alegre to BC, ride it.
 * Both ends must be east of the Serra Geral (the corridor runs along the coast).
 */
export function ridesLitoralSul(a: LatLng, b: LatLng): boolean {
  if (haversineKm(a, b) < 30) return false;
  const south = Math.max(Math.min(a.lat, b.lat), SOUTH_LAT);
  const north = Math.min(Math.max(a.lat, b.lat), NORTH_LAT);
  return north - south >= MIN_OVERLAP_DEG && Math.max(a.lng, b.lng) > -49.4;
}

/** The forecast peak on that day for a trip between the two points, or null. */
export function roadPeakOn(date: string, a: LatLng, b: LatLng): RoadPeak | null {
  const peak = LITORAL_SUL[date];
  return peak && ridesLitoralSul(a, b) ? { ...peak, source: ARTERIS } : null;
}
