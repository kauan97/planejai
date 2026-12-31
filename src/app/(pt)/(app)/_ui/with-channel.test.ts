import { afterEach, expect, it, vi } from "vitest";
import { withChannel } from "./journey";
import { VIA_KEY } from "./track";

const stored = (via: string | null) => vi.stubGlobal("sessionStorage", { getItem: (k: string) => (k === VIA_KEY ? via : null) });
afterEach(() => vi.unstubAllGlobals());

it("adds the channel of the visit only when the URL does not carry one", () => {
  stored("instagram");
  expect(withChannel("dias=3")).toBe("dias=3&via=instagram");
  expect(withChannel("dias=3&via=google")).toBe("dias=3&via=google");
  stored(null);
  expect(withChannel("dias=3")).toBe("dias=3");
});

it("keeps the query when the browser blocks the storage", () => {
  vi.stubGlobal("sessionStorage", { getItem: () => { throw new Error("blocked"); } });
  expect(withChannel("dias=3")).toBe("dias=3");
});
