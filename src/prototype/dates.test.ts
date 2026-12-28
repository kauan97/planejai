import { describe, expect, it } from "vitest";
import { destinationData } from "./data";

const CLIMATE = destinationData("florianopolis").climate;
import { holidayNamesIn, candidatePeriods, easter, longWeekends, nationalHolidays, peaksOf, pickDates, tripEnd, weekdayOf } from "./dates";

describe("holidays", () => {
  it("computes Easter and the movable dates", () => {
    expect(easter(2026)).toBe("2026-04-05");
    expect(easter(2027)).toBe("2027-03-28");
    const h = nationalHolidays(2027);
    expect(h.find((x) => x.name === "Sexta-feira Santa")?.date).toBe("2027-03-26");
    expect(h.filter((x) => x.name === "Carnaval").map((x) => x.date)).toEqual(["2027-02-08", "2027-02-09"]);
    expect(h.find((x) => x.name === "Consciência Negra")?.date).toBe("2027-11-20");
  });
});

describe("pickDates", () => {
  it("uses as few workdays as possible and explains why", () => {
    const choice = pickDates(12, 4, CLIMATE, "2026-11-06");
    const dates = Array.from({ length: 4 }, (_, i) => new Date(Date.parse(`${choice.start}T12:00:00Z`) + i * 864e5).toISOString().slice(0, 10));
    const workdays = dates.filter((d) => weekdayOf(d) % 6 !== 0 && !d.endsWith("12-25")).length;
    expect(workdays).toBeLessThanOrEqual(2);
    expect(choice.start.slice(0, 7)).toBe("2026-12");
    // 08/12/2026 (tech lead): no "folga" / "dias úteis" talk; not everyone is an employee.
    expect(choice.reasons.join(" ")).not.toMatch(/folga|dias? út/);
    expect(choice.reasons.join(" ")).toMatch(/chuva/);
  });

  it("stays away from Christmas–New Year when another option costs the same workdays", () => {
    const { start } = pickDates(12, 4, CLIMATE, "2026-11-06");
    expect(start < "2026-12-21").toBe(true);
  });

  it("keeps the trip inside the month, off the crowds and on the party nights when asked (27/12/2026)", () => {
    const T = "2026-12-27";
    for (const [m, d] of [[2, 10], [3, 5], [4, 4], [5, 3]] as const) expect(tripEnd(pickDates(m, d, CLIMATE, T).start, d).slice(5, 7)).toBe(String(m).padStart(2, "0"));
    for (const m of [1, 4, 5, 9, 10, 11]) {
      const { start, reasons } = pickDates(m, 4, CLIMATE, T, "pt", false, "BR", { quiet: true });
      expect(holidayNamesIn(Array.from({ length: 4 }, (_, i) => tripEnd(start, i + 1)))).toEqual([]);
      if (m === 1) expect(start > "2027-01-10").toBe(true);
      expect(reasons.join(" ")).toMatch(/Longe de feriado/);
    }
    const party = pickDates(3, 4, CLIMATE, T, "pt", false, "BR", { party: true });
    expect([4, 5]).toContain(weekdayOf(party.start));
    expect(holidayNamesIn(["2027-09-07"])).toHaveLength(1);
    expect(holidayNamesIn(["2027-02-08"])).toEqual([]); // Carnaval is a peak, named by peaksOf
  });

  it("rides a holiday when there is one", () => {
    // Nov 20, 2026 is a Friday: Fri–Sun costs no workday.
    const choice = pickDates(11, 3, CLIMATE, "2026-11-06");
    expect(choice.reasons.join(" ")).toMatch(/Aproveita (Consciência Negra|Proclamação)/);
    expect(choice.reasons.join(" ")).not.toMatch(/folga|dias? út/);
  });

  it("never starts in the past and rolls over to next year", () => {
    expect(pickDates(11, 3, CLIMATE, "2026-11-30").start.slice(0, 4)).toBe("2027");
    expect(pickDates(3, 3, CLIMATE, "2026-11-06").start.slice(0, 4)).toBe("2027");
  });
});

describe("peak weeks", () => {
  it("flags Holy Week and the July school holidays as peaks, with the trade-off spelled out", () => {
    const easterTrip = pickDates(3, 3, CLIMATE, "2027-03-01");
    if (easterTrip.start >= "2027-03-25" && easterTrip.start <= "2027-03-28") {
      expect(easterTrip.reasons.join(" ")).toMatch(/Semana Santa: espere preço e lotação mais altos/);
    }
    const july = pickDates(7, 4, CLIMATE, "2027-06-01");
    // The whole Jul 10–31 window is a peak, so a 4-day trip lands before it and says why.
    expect(july.start < "2027-07-10").toBe(true);
    expect(july.reasons.join(" ")).toMatch(/Fica fora de férias escolares de julho/);
  });
});

describe("long weekends (one-tap dates in the form)", () => {
  it("lists the next ones from tomorrow, with the bridge day and the peak warning", () => {
    const list = longWeekends("2026-12-01", 4);
    expect(list.map((l) => [l.name, l.start, l.days, l.bridge])).toEqual([
      ["Natal", "2026-12-24", 4, 1],
      ["Ano-Novo", "2027-01-01", 3, 0], // Friday
      ["Carnaval", "2027-02-06", 4, 0], // Saturday to Tuesday
      ["Sexta-feira Santa", "2027-03-26", 3, 0],
    ]);
    expect(list[0]!.peaks).toEqual(["Natal e Réveillon"]);
    expect(list[2]!.peaks).toEqual(["Carnaval"]);
  });

  it("bridges a Thursday or Tuesday holiday and skips mid-week and weekend ones", () => {
    // 2027: Tiradentes is a Wednesday (skipped), Corpus Christi a Thursday (Thu–Sun, Friday off).
    const corpus = longWeekends("2027-04-01", 8).find((l) => l.name === "Corpus Christi")!;
    expect([corpus.start, corpus.days, corpus.bridge]).toEqual(["2027-05-27", 4, 1]);
    expect(longWeekends("2027-04-01", 8).some((l) => l.name === "Tiradentes" && l.start.startsWith("2027"))).toBe(false);
  });

  it("has no Christmas long weekend when the 25th is on a weekend (2027: a Saturday)", () => {
    expect(longWeekends("2027-11-01", 6).some((l) => l.name === "Natal" && l.start.startsWith("2027"))).toBe(false);
    expect(longWeekends("2026-11-01", 6).find((l) => l.name === "Natal")?.start).toBe("2026-12-24"); // a Friday
  });

  it("names peaks for any range and none outside them", () => {
    expect(peaksOf("2026-12-30", 4)).toEqual(["Natal e Réveillon"]);
    expect(peaksOf("2027-03-10", 4)).toEqual([]);
    expect(peaksOf("2027-07-15", 3, "es")).toHaveLength(1);
    expect(tripEnd("2026-12-30", 4)).toBe("2027-01-02");
  });
});

describe("candidatePeriods: a window of months, long weekends only, sun preferred (interview, 07/12/2026)", () => {
  // Rain chance per month (Florianópolis averages, rounded): drier in the cold months.
  const rain = [0.67, 0.6, 0.55, 0.43, 0.38, 0.35, 0.27, 0.33, 0.42, 0.56, 0.5, 0.59];
  const rainOf = (m: number) => rain[m - 1]!;
  const firstHalf = [1, 2, 3, 4, 5, 6];

  it("the long weekends of the first half of 2027, as the calendar has them", () => {
    const all = longWeekends("2026-12-07", 12).map((w) => [w.name, w.start, w.days, w.bridge]);
    expect(all).toContainEqual(["Carnaval", "2027-02-06", 4, 0]);
    expect(all).toContainEqual(["Sexta-feira Santa", "2027-03-26", 3, 0]);
    expect(all).toContainEqual(["Corpus Christi", "2027-05-27", 4, 1]);
    // Tiradentes on a Wednesday and May 1st on a Saturday make no long weekend.
    expect(all.some(([name, start]) => name === "Tiradentes" && String(start).startsWith("2027"))).toBe(false);
  });

  it("only long weekends inside the window, peaks labelled and ranked lower, never hidden", () => {
    const got = candidatePeriods({ months: firstHalf, days: 4, holiday: true, sunny: true, today: "2026-12-07", rainOf });
    expect(got.map((p) => p.holiday)).toEqual(["Corpus Christi", "Sexta-feira Santa", "Carnaval"]);
    expect(got.every((p) => Number(p.start.slice(5, 7)) <= 6)).toBe(true);
    expect(got[1]!.peaks).toEqual(["Semana Santa"]);
    expect(got[0]!.days).toBe(4);
  });

  it("without the holiday: the best stretch of each month, the drier months first when sun is asked", () => {
    const got = candidatePeriods({ months: [1, 5], days: 4, holiday: false, sunny: true, today: "2026-12-07", rainOf });
    expect(got.map((p) => p.start.slice(5, 7))).toEqual(["05", "01"]);
    expect(got.every((p) => p.days === 4 && p.holiday === null)).toBe(true);
  });

  it("an empty window means any month of the next year", () => {
    expect(candidatePeriods({ months: [], days: 3, holiday: true, sunny: false, today: "2026-12-07" }).length).toBe(3);
  });
});

describe("candidatePeriods with a pregnant traveler (travel-critic, 07/12/2026)", () => {
  it("puts the crowded peaks (Carnaval) last and flags the optional days off", () => {
    const opts = { months: [1, 2, 3, 4, 5, 6], days: 4, holiday: true, sunny: true, today: "2026-12-07", rainOf: () => 0.3 };
    const gest = candidatePeriods({ ...opts, gest: true });
    expect(gest[0]!.holiday).toBe("Corpus Christi");
    expect(gest[0]!.optional).toBe(true);
    expect(gest.slice(1).every((p) => p.peaks.length > 0)).toBe(true);
    expect(candidatePeriods({ ...opts, count: 8 }).find((p) => p.holiday === "Sexta-feira Santa")?.optional).toBe(false);
  });
});
