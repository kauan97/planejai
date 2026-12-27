import { describe, expect, it } from "vitest";
import { formatDay } from "./day-format";

describe("formatDay", () => {
  it("writes the day per language and format, without mixing the reused formats", () => {
    const o = { weekday: "short", day: "numeric", month: "short" } as const;
    for (let i = 0; i < 2; i++) {
      expect(formatDay("2026-12-27", "pt-BR", o)).toBe("dom, 27 de dez");
      expect(formatDay("2026-12-27", "pt-BR", { month: "long" })).toBe("dezembro");
      expect(formatDay("2026-12-27", "es-AR", { month: "long" })).toBe("diciembre");
    }
  });
});
