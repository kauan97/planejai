import { describe, expect, it } from "vitest";
import { ridesLitoralSul, roadPeakOn } from "./road-peaks";

const FLORIPA = { lat: -27.59, lng: -48.55 };
const CURITIBA = { lat: -25.43, lng: -49.27 };
const PORTO_ALEGRE = { lat: -30.03, lng: -51.23 };
const BC = { lat: -26.99, lng: -48.63 };
const URUBICI = { lat: -28.01, lng: -49.59 };
const BLUMENAU = { lat: -26.92, lng: -49.07 };

describe("ridesLitoralSul", () => {
  it("rides it: Curitiba, Blumenau or Porto Alegre to BC", () => {
    expect(ridesLitoralSul(CURITIBA, FLORIPA)).toBe(true);
    expect(ridesLitoralSul(BLUMENAU, FLORIPA)).toBe(true);
    expect(ridesLitoralSul(PORTO_ALEGRE, BC)).toBe(true);
  });
  it("stays out: Porto Alegre to Florianópolis (BR-101 Sul) and Florianópolis to Urubici (BR-282)", () => {
    expect(ridesLitoralSul(PORTO_ALEGRE, FLORIPA)).toBe(false);
    expect(ridesLitoralSul(FLORIPA, URUBICI)).toBe(false);
  });
});

describe("roadPeakOn", () => {
  it("gives the forecast with its source on a listed day, and nothing on others", () => {
    expect(roadPeakOn("2027-01-01", CURITIBA, FLORIPA)).toMatchObject({ from: "09:00", to: "17:00", source: { checked: "2026-12-30" } });
    expect(roadPeakOn("2027-01-05", CURITIBA, FLORIPA)).toBeNull();
  });
});
