import { expect, test } from "vitest";
import { fmt } from "./engine";

test("fmt: the shared formatter prints the same as toLocaleString", () => {
  for (const n of [0, 7, 999, 1000, 1234.5, 12345.49, 1234567, -350])
    expect(fmt(n)).toBe(n.toLocaleString("pt-BR", { maximumFractionDigits: 0 }));
});
