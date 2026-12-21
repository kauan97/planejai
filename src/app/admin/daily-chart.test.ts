import { describe, expect, it } from "vitest";
import { brHourLabel, dayBars, hourBars, visibleDays } from "./DailyChart";

const day = (d: number, roteiro: number, inicio = 0, acessos = 0) => ({ day: `2026-12-${String(d).padStart(2, "0")}`, acessos, roteiro, kept: 0, inicio });

describe("daily chart", () => {
  it("cuts empty days before the first activity but keeps two weeks", () => {
    const perDay = Array.from({ length: 28 }, (_, i) => day(i + 1, i >= 25 ? 5 : 0));
    expect(visibleDays(perDay)).toHaveLength(14);
    expect(visibleDays(perDay)[0]?.day).toBe("2026-12-15");
  });
  it("the last day is today and partial; the readout says the numbers", () => {
    const bars = dayBars([day(20, 41, 15, 55), day(21, 3, 13, 1)]);
    expect(bars.at(-1)).toMatchObject({ axis: "hoje", partial: true, readout: "21/12 (hoje, até agora): 1 acesso · 3 roteiros · 0 PDF ou compart. · 13 inícios" });
  });
  it("hours are shown in Brasília and the last one is the running hour", () => {
    expect(brHourLabel("2026-12-21T01")).toBe("22h");
    expect(brHourLabel("2026-12-21T13")).toBe("10h");
    const bars = hourBars([{ hour: "2026-12-21T12", roteiro: 1, kept: 1 }, { hour: "2026-12-21T13", roteiro: 0, kept: 0 }]);
    expect(bars[0]?.readout).toBe("9h: 1 roteiro · 1 PDF ou compart.");
    expect(bars[1]).toMatchObject({ axis: "agora", partial: true });
  });
});
