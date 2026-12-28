import { afterEach, describe, expect, it } from "vitest";
import { localToday } from "./today";

const tz = process.env.TZ;
afterEach(() => {
  if (tz === undefined) delete process.env.TZ;
  else process.env.TZ = tz;
});

describe("localToday", () => {
  it("keeps the Brazilian day after 21h, when UTC is already tomorrow", () => {
    process.env.TZ = "America/Sao_Paulo";
    expect(localToday(new Date("2026-12-28T01:30:00Z"))).toBe("2026-12-27");
    expect(localToday(new Date("2026-12-28T03:00:00Z"))).toBe("2026-12-28");
  });
});
