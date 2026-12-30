import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, type Itinerary } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { tuneQuiz } from "./quiz";
import { understand } from "./understand";

/** "Ida e volta" by period (08/12/2026): estimated times that shape the first and last day; a ticket wins. */
const build = (trip: TripParams): Itinerary => buildItinerary(trip, buildVersions(trip)[0]!, { today: "2026-11-09" });
const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const BY_CAR = { ...DEFAULTS, destino: "florianopolis", de: "4106902", chegada: "own_car", dias: 4, mes: 3 } as TripParams; // Curitiba

describe("Ida e volta", () => {
  it("without a period, nothing changes", () => {
    const it = build(BY_CAR);
    expect(it.travel).toEqual({ outbound: null, back: null });
  });

  it("leaving home at night: day 1 has no morning or lunch, and says the estimate", () => {
    const it = build({ ...BY_CAR, ida: "noite" });
    expect(it.travel.outbound?.leaveHome).toBe("19:00");
    expect(minutes(it.travel.outbound!.arrive)).toBeGreaterThan(19 * 60);
    expect(it.days[0]!.stops.some((s) => s.slot === "morning" || s.slot === "lunch" || s.slot === "afternoon")).toBe(false);
  });

  it("leaving at dawn by car keeps more of day 1 than leaving at night", () => {
    const dawn = build({ ...BY_CAR, ida: "madrugada" });
    const night = build({ ...BY_CAR, ida: "noite" });
    expect(dawn.days[0]!.stops.length).toBeGreaterThan(night.days[0]!.stops.length);
  });

  it("heading back in the morning: the last day only keeps what ends before leaving", () => {
    const it = build({ ...BY_CAR, volta: "manha" });
    expect(it.travel.back?.leave).toBe("10:00");
    expect(it.departure?.leaveAt).toBe("10:00");
    const last = it.days.at(-1)!;
    for (const s of last.stops) expect(minutes(s.end)).toBeLessThanOrEqual(10 * 60 + 15);
  });

  it("a ticket time wins over the period", () => {
    const it = build({ ...BY_CAR, ida: "noite", chega: "09:00", volta: "manha", parte: "20:00" });
    expect(it.travel).toEqual({ outbound: null, back: null });
    expect(it.departure?.assumed).toBe(false);
  });

  it("'Me recomende' by car from far away: leave early, with the reason", () => {
    const it = build({ ...BY_CAR, de: "3550308", ida: "unknown", volta: "unknown" }); // São Paulo, ~9 h by road
    expect(minutes(it.travel.outbound!.leaveHome)).toBeLessThanOrEqual(6 * 60);
    expect(it.travel.outbound!.reason).toMatch(/sair cedo/);
    // Over 9 h of road: the way back starts early too, to get home before dark (simulated users, 27/12/2026).
    expect(minutes(it.travel.back!.leave)).toBeLessThanOrEqual(9 * 60);
    expect(it.travel.back!.reason).toMatch(/não dirigir de noite/);
  });

  it("'Me recomende' by car from closer: back in the early afternoon", () => {
    const it = build({ ...BY_CAR, de: "4106902", ida: "unknown", volta: "unknown" }); // Curitiba, ~4 h
    expect(it.travel.back).toMatchObject({ leave: "14:00" });
    // Busy dates (season, holiday, Sunday return) warn about traffic; calm ones just say why early afternoon.
    expect(it.travel.back!.reason).toMatch(/costuma travar|começo da tarde/);
  });

  it("'Me recomende' on a long weekend warns about the road; on calm dates it does not", () => {
    const busy = build({ ...BY_CAR, ida: "unknown", volta: "unknown", feriado: true });
    expect(busy.travel.back!.reason).toMatch(/costuma travar/);
    // March, no holiday: the traffic line only when leaving on a Friday or Saturday.
    const calm = build({ ...BY_CAR, ida: "unknown", volta: "unknown", feriado: false });
    const day = new Date(`${calm.days[0]!.date}T12:00:00Z`).getUTCDay();
    expect(/encher/.test(calm.travel.outbound!.reason ?? "")).toBe(day === 5 || day === 6);
  });

  it("arriving after dark in the mountains: the road tip on day 1", () => {
    const it = build({ ...BY_CAR, destino: "urubici", mes: 7, ida: "tarde" });
    if (minutes(it.travel.outbound!.arrive) >= 18 * 60 || it.travel.outbound!.afterMidnight) {
      expect(it.days[0]!.tips.join(" ")).toMatch(/serra/);
    }
  });

  it("Personalizar offers both questions from 2 days, with 'Me recomende'", () => {
    const keys = tuneQuiz("florianopolis", "pt", { ...BY_CAR }).map((q) => q.key);
    expect(keys).toContain("ida");
    expect(keys).toContain("volta");
    const ida = tuneQuiz("florianopolis", "pt", { ...BY_CAR }).find((q) => q.key === "ida")!;
    expect(ida.options.map((o) => o.value)).toContain("unknown");
    expect(tuneQuiz("florianopolis", "pt", { ...BY_CAR, dias: 1 }).map((q) => q.key)).not.toContain("ida");
  });

  it("Conte sua viagem: 'saio sexta à noite… voltamos domingo à tarde', never 'gostamos de sair à noite'", () => {
    const u = understand("Saio sexta à noite de Curitiba com minha esposa, 3 dias em Floripa, voltamos domingo à tarde", "2026-12-08");
    expect(u.trip).toMatchObject({ ida: "noite", volta: "tarde" });
    expect(understand("vamos sair de madrugada", "2026-12-08").trip.ida).toBe("madrugada");
    const night = understand("gostamos de sair à noite e voltar cedo pro hotel", "2026-12-08");
    expect(night.trip.ida).toBeUndefined();
    expect(night.trip.volta).toBeUndefined();
  });
});

describe("Ida e volta no pico previsto da BR-101 (road-peaks.ts)", () => {
  const NEW_YEAR = { ...BY_CAR, inicio: "2026-12-31", dias: 4, mes: 12, ida: "unknown", volta: "unknown" } as TripParams;

  it("Curitiba to Florianópolis over New Year: leave after the Arteris peak, both ways, saying the source", () => {
    const it = build(NEW_YEAR);
    expect(it.travel.outbound).toMatchObject({ leaveHome: "18:00" });
    expect(it.travel.outbound!.reason).toBe("A Arteris prevê pico na BR-101 nesse dia da 1h às 18h: sugerimos sair depois das 18h. Confira o Waze antes de sair");
    // Sunday 03/01: peak 0h-15h, so not the generic "até umas 14h".
    expect(it.travel.back).toMatchObject({ leave: "15:00" });
    expect(it.travel.back!.reason).toMatch(/depois das 15h/);
  });

  it("never before the peak: on 1º de janeiro it waits until the afternoon (no driving the morning after)", () => {
    const it = build({ ...NEW_YEAR, inicio: "2027-01-01", dias: 3 }); // back on 03/01
    expect(it.travel.outbound).toMatchObject({ leaveHome: "17:00" });
    expect(it.travel.back!.reason).toMatch(/da meia-noite às 15h/);
  });

  it("in Spanish too, with the source's hours", () => {
    const it = build({ ...NEW_YEAR, lang: "es" } as TripParams);
    expect(it.travel.outbound!.reason).toMatch(/Arteris prevé el pico de la BR-101 ese día de la 1 h a las 18 h/);
  });

  it("a road off the corridor keeps the usual advice: Porto Alegre to Florianópolis rides BR-101 Sul", () => {
    const it = build({ ...NEW_YEAR, de: "4314902" });
    expect(it.travel.outbound!.reason ?? "").not.toMatch(/Arteris/);
    expect(it.travel.back?.reason ?? "").not.toMatch(/Arteris/);
  });

  it("outside the forecast dates nothing changes", () => {
    const it = build({ ...NEW_YEAR, inicio: "2027-01-08" });
    expect(it.travel.outbound!.reason).not.toMatch(/Arteris/);
  });

  it("a chosen period wins over the forecast", () => {
    const it = build({ ...NEW_YEAR, ida: "manha", volta: "manha" });
    expect(it.travel.outbound).toMatchObject({ leaveHome: "08:00", reason: null });
    expect(it.travel.back).toMatchObject({ leave: "10:00", reason: null });
  });
});
