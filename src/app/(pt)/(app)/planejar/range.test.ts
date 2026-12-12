import { describe, expect, it } from "vitest";
import { addDaysIso, isDisabled, isWeekend, monthGrid, shiftMonth, spanDays, tapDay } from "./range";

describe("tapDay", () => {
  it("first tap sets the departure and asks for the return; the second fills both", () => {
    const a = tapDay("start", undefined, "2027-02-05");
    expect(a).toEqual({ start: "2027-02-05", phase: "end", done: false });
    expect(tapDay(a.phase, a.start, "2027-02-09")).toEqual({ start: "2027-02-05", end: "2027-02-09", phase: "end", done: true });
  });

  it("a one-day trip: the same day twice", () => {
    expect(tapDay("end", "2027-02-05", "2027-02-05")).toMatchObject({ end: "2027-02-05", done: true });
  });

  it("choosing the return before the departure moves the departure there", () => {
    expect(tapDay("end", "2027-02-10", "2027-02-07")).toEqual({ start: "2027-02-07", phase: "end", done: false });
  });

  it("opened from 'Volta' with a departure set: one tap changes only the return", () => {
    expect(tapDay("end", "2027-02-05", "2027-02-12")).toEqual({ start: "2027-02-05", end: "2027-02-12", phase: "end", done: true });
  });

  it("opened from 'Ida' starts over even with dates set", () => {
    expect(tapDay("start", "2027-02-05", "2027-03-01")).toEqual({ start: "2027-03-01", phase: "end", done: false });
  });
});

describe("isDisabled", () => {
  const base = { min: "2026-12-13", maxDays: 15 };
  it("blocks days before the minimum", () => {
    expect(isDisabled("2026-12-12", { ...base, phase: "start" })).toBe(true);
    expect(isDisabled("2026-12-13", { ...base, phase: "start" })).toBe(false);
  });
  it("choosing the return, blocks trips longer than maxDays but not days before the departure", () => {
    const o = { ...base, phase: "end" as const, start: "2027-01-01" };
    expect(isDisabled("2027-01-15", o)).toBe(false); // 15 days
    expect(isDisabled("2027-01-16", o)).toBe(true); // 16 days
    expect(isDisabled("2026-12-20", o)).toBe(false); // becomes the new departure
  });
});

it("spanDays counts both ends and crosses months and years", () => {
  expect(spanDays("2026-12-30", "2027-01-02")).toBe(4);
  expect(addDaysIso("2027-02-27", 2)).toBe("2027-03-01");
});

it("monthGrid starts on Sunday and pads the weeks", () => {
  const feb = monthGrid(2027, 2); // 1 Feb 2027 is a Monday
  expect(feb[0]).toEqual([null, "2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05", "2027-02-06"]);
  expect(feb.flat().filter(Boolean)).toHaveLength(28);
  expect(feb.every((w) => w.length === 7)).toBe(true);
});

it("shiftMonth crosses years both ways", () => {
  expect(shiftMonth("2026-12", 1)).toBe("2027-01");
  expect(shiftMonth("2027-01", -1)).toBe("2026-12");
});

it("isWeekend is Saturday or Sunday", () => {
  expect([isWeekend("2027-02-06"), isWeekend("2027-02-07"), isWeekend("2027-02-08")]).toEqual([true, true, false]);
});
