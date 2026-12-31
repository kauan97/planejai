import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DAY_MS, readTracker, STAY_MS, type ReadMark } from "./day-read";

describe("how far the itinerary was read", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const make = (sent = new Set<string>()) => {
    const out: ReadMark[] = [];
    return { out, sent, t: readTracker("floripa:4", sent, (m) => out.push(m)) };
  };

  it("counts a day as read when its end stays on screen", () => {
    const { out, t } = make();
    t.day(1);
    vi.advanceTimersByTime(DAY_MS);
    t.dayEnd(1, true);
    vi.advanceTimersByTime(STAY_MS - 1);
    expect(out).toEqual([{ kind: "dia", day: 1 }]);
    vi.advanceTimersByTime(1);
    expect(out).toEqual([{ kind: "dia", day: 1 }, { kind: "leu", day: 1 }]);
  });
  it("does not count a fling, nor a short day before its three seconds", () => {
    const { out, t } = make();
    t.day(2);
    t.dayEnd(2, true);
    vi.advanceTimersByTime(STAY_MS);
    expect(out).toHaveLength(1);
    t.dayEnd(2, false);
    vi.advanceTimersByTime(60_000);
    expect(out).toHaveLength(1);
  });
  it("sends each mark once, also after the days are drawn again", () => {
    const a = make();
    a.t.day(1);
    a.t.pageEnd(true);
    vi.advanceTimersByTime(STAY_MS);
    expect(a.out).toEqual([{ kind: "dia", day: 1 }, { kind: "fim" }]);
    const b = make(a.sent);
    b.t.day(1);
    b.t.pageEnd(true);
    vi.advanceTimersByTime(STAY_MS);
    expect(b.out).toEqual([]);
  });
  it("forgets what was waiting when it stops", () => {
    const { out, t } = make();
    t.pageEnd(true);
    t.stop();
    vi.advanceTimersByTime(STAY_MS);
    expect(out).toEqual([]);
  });
});
