import { describe, expect, it } from "vitest";
import { describeOpeningHours, isOpenAt, parseOpeningHours } from "./hours";

const SUN = 0, MON = 1, SAT = 6;
const at = (h: number, m = 0) => h * 60 + m;

describe("parseOpeningHours (real Floripa values)", () => {
  it("reads weekday ranges with split shifts, and later rules override", () => {
    const hours = parseOpeningHours("Tu-Sa 11:30-15:30, 18:30-23:30; Su 11:30-15:30");
    expect(isOpenAt(hours, SAT, at(12))).toBe(true);
    expect(isOpenAt(hours, SAT, at(17))).toBe(false);
    expect(isOpenAt(hours, SUN, at(19))).toBe(false);
    expect(isOpenAt(hours, MON, at(12))).toBe(false); // Monday not listed = closed
  });

  it("handles opening past midnight on the next day", () => {
    const hours = parseOpeningHours("Mo-Sa 18:00-02:00");
    expect(isOpenAt(hours, SAT, at(23))).toBe(true);
    expect(isOpenAt(hours, SUN, at(1))).toBe(true); // Saturday night spills into Sunday
    expect(isOpenAt(hours, SUN, at(3))).toBe(false);
  });

  it("knows 24/7, off and spacing variants", () => {
    expect(isOpenAt(parseOpeningHours("24/7"), MON, at(4))).toBe(true);
    expect(isOpenAt(parseOpeningHours("Mo-Su 11:00-23:00; Mo off"), MON, at(12))).toBe(false);
    expect(isOpenAt(parseOpeningHours("Mo-Su 11:00 - 15:00"), MON, at(12))).toBe(true);
  });

  it("returns unknown instead of guessing on unsupported syntax", () => {
    for (const raw of ["Dec-Mar: Mo-Fr 09:00-23:30", "sunrise-sunset", "We,Fr,Sa", 'Mo-Fr 07:00-19:00 open "Peixarias"', "PH -1 day 22:00-23:59"]) {
      expect(parseOpeningHours(raw)).toBeNull();
    }
    expect(isOpenAt(null, MON, at(12))).toBeNull();
  });
});

describe("opening hours in plain Portuguese", () => {
  it("groups days and spells hours out", () => {
    expect(describeOpeningHours("Tu-Su 12:00-21:00")).toBe("de terça a domingo, das 12h às 21h");
    expect(describeOpeningHours("Mo-Su 11:00-23:00")).toBe("todos os dias, das 11h às 23h");
    expect(describeOpeningHours("Mo-Fr 11:00-15:00,18:00-23:30; Sa,Su 12:00-00:00")).toBe(
      "de segunda a sexta, das 11h às 15h e das 18h às 23h30; sábado e domingo, das 12h à meia-noite",
    );
    expect(describeOpeningHours("24/7")).toBe("todos os dias, 24 horas");
    expect(describeOpeningHours("Fr 22:00-02:00")).toBe("sexta, das 22h às 2h");
  });

  it("returns null outside the supported subset", () => {
    expect(describeOpeningHours("Mo-Fr 08:00-12:00; PH off; Dec 25 off")).toBeNull();
  });
});
