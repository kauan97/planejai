import { expect, test, vi } from "vitest";

const renderSVG = vi.fn((text: string) => `<svg>${text}</svg>`);
vi.mock("uqr", () => ({ renderSVG }));

test("qrSvg: nothing before the renderer loads, then one drawing per text (30/12/2026)", async () => {
  const { loadQr, qrSvg } = await import("./short-link");
  expect(qrSvg("a")).toBeNull();
  expect(await loadQr()).toBe(true);
  const first = qrSvg("a");
  expect(first).toContain("a");
  expect(qrSvg("a")).toBe(first);
  expect(qrSvg("b")).not.toBe(first);
  expect(renderSVG).toHaveBeenCalledTimes(2);
});
