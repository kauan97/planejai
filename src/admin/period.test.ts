import { describe, expect, it } from "vitest";
import { hourRange, isHourly, isLive, parsePeriod, periodDays, periodHours, periodLabel, periodParams, previousLabel, previousPeriod } from "./period";

// 12:00 UTC = 09:00 in Brasília, Friday 18/12/2026.
const NOW = new Date("2026-12-18T12:00:00Z");

describe("the date filter of the metrics screens", () => {
  it("presets end today in Brasília (02h UTC is still yesterday there)", () => {
    expect(parsePeriod({}, NOW)).toMatchObject({ from: "2026-12-12", to: "2026-12-18", days: 7, preset: "7d" });
    expect(parsePeriod({ periodo: "hoje" }, new Date("2026-12-19T02:30:00Z"))).toMatchObject({ from: "2026-12-18", to: "2026-12-18", days: 1 });
    expect(parsePeriod({ periodo: "ontem" }, NOW)).toMatchObject({ from: "2026-12-17", to: "2026-12-17" });
    expect(parsePeriod({ periodo: "90d" }, NOW)).toMatchObject({ from: "2026-09-20", days: 90, minDay: "2025-12-19" });
    expect(parsePeriod({ periodo: "12m" }, NOW)).toMatchObject({ from: "2025-12-19", days: 365, preset: "12m" });
    expect(parsePeriod({ periodo: "lixo" }, NOW, "90d").preset).toBe("90d");
  });
  it("a specific day or range, clamped to the 12 months of trips and to today, reversed dates swapped", () => {
    expect(parsePeriod({ de: "2026-12-10" }, NOW)).toMatchObject({ from: "2026-12-10", to: "2026-12-10", days: 1, preset: null });
    expect(parsePeriod({ de: "2026-12-15", ate: "2026-12-10" }, NOW)).toMatchObject({ from: "2026-12-10", to: "2026-12-15", days: 6 });
    expect(parsePeriod({ de: "2025-01-01", ate: "2027-01-01" }, NOW)).toMatchObject({ from: "2025-12-19", to: "2026-12-18" });
    expect(parsePeriod({ de: "2026-02-31" }, NOW).preset).toBe("7d");
    // Dates that match a preset become the preset (its button lights up).
    expect(parsePeriod({ de: "2026-12-18", ate: "2026-12-18" }, NOW).preset).toBe("hoje");
  });
  it("the previous period has the same length, just before", () => {
    const p = parsePeriod({ de: "2026-12-10", ate: "2026-12-12" }, NOW);
    expect(previousPeriod(p)).toMatchObject({ from: "2026-12-07", to: "2026-12-09", days: 3 });
    expect(previousLabel(p)).toBe("os 3 dias anteriores");
    expect(previousLabel(parsePeriod({ periodo: "hoje" }, NOW))).toBe("o dia anterior");
  });
  it("a Brasília day is 03h to 03h UTC; hours stop at the running hour", () => {
    const today = parsePeriod({ periodo: "hoje" }, NOW);
    expect(hourRange(today)).toEqual(["2026-12-18T03", "2026-12-19T03"]);
    expect(periodHours(today, NOW)).toEqual(["2026-12-18T03", "2026-12-18T04", "2026-12-18T05", "2026-12-18T06", "2026-12-18T07", "2026-12-18T08", "2026-12-18T09", "2026-12-18T10", "2026-12-18T11", "2026-12-18T12"]);
    expect(periodHours(parsePeriod({ periodo: "ontem" }, NOW), NOW)).toHaveLength(24);
    expect(isHourly(today)).toBe(true);
    expect(isHourly(parsePeriod({ periodo: "7d" }, NOW))).toBe(false);
    expect(periodDays({ from: "2026-12-30", to: "2027-01-02" })).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("labels and the params that rebuild the period", () => {
    expect(periodLabel(parsePeriod({ periodo: "28d" }, NOW))).toBe("28 dias, com hoje");
    expect(periodLabel(parsePeriod({ periodo: "ontem" }, NOW))).toBe("Ontem (17/12)");
    expect(periodLabel(parsePeriod({ de: "2026-12-01", ate: "2026-12-05" }, NOW))).toBe("01/12 a 05/12");
    expect(periodParams(parsePeriod({ periodo: "28d" }, NOW))).toEqual({ periodo: "28d" });
    expect(periodParams(parsePeriod({ de: "2026-12-01" }, NOW))).toEqual({ de: "2026-12-01", ate: "2026-12-01" });
  });
  it("refreshes on its own only while the period is happening and short (D1 rows read)", () => {
    expect(isLive(parsePeriod({ periodo: "hoje" }, NOW))).toBe(true);
    expect(isLive(parsePeriod({ periodo: "7d" }, NOW))).toBe(true);
    expect(isLive(parsePeriod({ periodo: "28d" }, NOW))).toBe(false);
    expect(isLive(parsePeriod({ periodo: "ontem" }, NOW))).toBe(false);
    expect(isLive(parsePeriod({ de: "2026-12-10", ate: "2026-12-12" }, NOW))).toBe(false);
  });
});
