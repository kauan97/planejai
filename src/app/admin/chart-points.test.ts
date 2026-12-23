import { describe, expect, it } from "vitest";
import type { SeriesPoint } from "@/admin/metrics";
import { parsePeriod } from "@/admin/period";
import { brHourLabel, dayWithWeekday, trafficPoints, tripPoints } from "./chart-points";
import { niceTicks, spreadLabels, tickIndexes } from "./LineChart";

const NOW = new Date("2026-12-18T12:00:00Z");
const pt = (key: string, roteiros: number | null): SeriesPoint => ({ key, roteiros, pessoas: roteiros === null ? null : Math.max(0, roteiros - 1), kept: roteiros === null ? null : 0, keptPessoas: roteiros === null ? null : 0 });

describe("chart points", () => {
  it("hours in Brasília; the running hour is partial; later hours have no value", () => {
    const period = parsePeriod({ periodo: "hoje" }, NOW);
    const series = [pt("2026-12-18T11", 3), pt("2026-12-18T12", 1), pt("2026-12-18T13", null)];
    const points = tripPoints({ series, compare: [pt("2026-12-17T11", 2), pt("2026-12-17T12", 0), pt("2026-12-17T13", 4)], hourly: true, period });
    expect(points.map((p) => [p.axis, p.label, p.values[0], p.compare, p.partial])).toEqual([
      ["8h", "8h–9h", 3, 2, false],
      ["9h", "9h–10h", 1, 0, true],
      ["10h", "10h–11h", null, 4, false],
    ]);
    expect(points[0]?.values).toEqual([3, 2, 0]);
  });
  it("days with the weekday; a closed period has no partial point", () => {
    const period = parsePeriod({ de: "2026-12-14", ate: "2026-12-15" }, NOW);
    expect(dayWithWeekday("2026-12-14")).toBe("seg. 14/12");
    const points = tripPoints({ series: [pt("2026-12-14", 1), pt("2026-12-15", 2)], compare: [], hourly: false, period: { ...period, days: 3 } });
    expect(points.map((p) => [p.axis, p.partial, p.compare])).toEqual([
      ["14/12", false, null],
      ["15/12", false, null],
    ]);
    expect(trafficPoints({ traffic: [{ day: "2026-12-18", acessos: 9, inicio: 2 }], period: parsePeriod({ periodo: "hoje" }, NOW) })[0]).toMatchObject({ values: [9, 2], partial: true });
    expect(brHourLabel("2026-12-21T01")).toBe("22h");
  });
  it("round y ticks, x labels that fit, end labels that never overlap", () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(3)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(17)).toEqual([0, 5, 10, 15, 20]);
    expect(niceTicks(130)).toEqual([0, 50, 100, 150]);
    expect(tickIndexes(24, 300)).toEqual([0, 6, 12, 18, 23]);
    expect(tickIndexes(7, 700)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(tickIndexes(1, 300)).toEqual([0]);
    const ys = spreadLabels([
      { i: 0, y: 100 },
      { i: 1, y: 104 },
      { i: 2, y: 160 },
    ]);
    expect([ys.get(0), ys.get(1), ys.get(2)]).toEqual([100, 113, 160]);
  });
});
