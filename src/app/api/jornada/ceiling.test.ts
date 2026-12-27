import { beforeEach, describe, expect, it, vi } from "vitest";
import { testD1 } from "@/admin/test-d1";
import { JOURNEY_INSERT } from "./journey";
import { countWritten, JOURNEY_CEILING, journeyFull, resetCeiling, type CeilingDb } from "./ceiling";

const NOW = Date.parse("2026-12-26T12:00:00Z");
const MIN = 60_000;
const counting = (...answers: number[]) => {
  const first = vi.fn(async () => ({ n: answers.length > 1 ? answers.shift()! : answers[0]! }));
  return { first, db: { prepare: () => ({ bind: () => ({ first }) }) } as unknown as CeilingDb };
};

describe("daily ceiling of the journey history", () => {
  beforeEach(resetCeiling);

  it("counts only the last 24 hours, in the real table", async () => {
    const d1 = testD1();
    const add = async (eid: string, hoursAgo: number) =>
      d1.prepare(JOURNEY_INSERT).bind("visitor12345", "tabtabtab123", eid, null, new Date(NOW - hoursAgo * 60 * MIN).toISOString(), "clique", "/planejar", null, null, null).run();
    d1.sql.exec("BEGIN");
    for (let i = 0; i < JOURNEY_CEILING - 1; i++) await add(`e${i}`, 1);
    for (let i = 0; i < 5; i++) await add(`old${i}`, 25);
    d1.sql.exec("COMMIT");
    expect(await journeyFull(d1 as unknown as CeilingDb, NOW)).toBe(false);
    await add("last", 1);
    resetCeiling();
    expect(await journeyFull(d1 as unknown as CeilingDb, NOW)).toBe(true);
  });

  it("keeps the count for a while and adds what it writes", async () => {
    const { db, first } = counting(JOURNEY_CEILING - 10);
    expect(await journeyFull(db, NOW)).toBe(false);
    countWritten(9);
    expect(await journeyFull(db, NOW + MIN)).toBe(false);
    countWritten(1);
    expect(await journeyFull(db, NOW + 2 * MIN)).toBe(true);
    expect(first).toHaveBeenCalledOnce();
  });

  it("counts again after 10 minutes or 500 events, and once an hour when full", async () => {
    const { db, first } = counting(100, 700, JOURNEY_CEILING, 50);
    await journeyFull(db, NOW);
    await journeyFull(db, NOW + 11 * MIN);
    expect(first).toHaveBeenCalledTimes(2);
    countWritten(500);
    expect(await journeyFull(db, NOW + 12 * MIN)).toBe(true);
    expect(first).toHaveBeenCalledTimes(3);
    expect(await journeyFull(db, NOW + 60 * MIN)).toBe(true);
    expect(first).toHaveBeenCalledTimes(3);
    expect(await journeyFull(db, NOW + 73 * MIN)).toBe(false);
  });

  it("lets the events through when the count fails", async () => {
    const db = { prepare: () => ({ bind: () => ({ first: () => Promise.reject(new Error("down")) }) }) } as unknown as CeilingDb;
    expect(await journeyFull(db, NOW)).toBe(false);
  });
});
