import { describe, expect, it } from "vitest";
import { ALL_CONTENT_PAGES } from "./pages";
import { editorialWords, readingMinutes } from "./reading";

describe("reading time of the guides", () => {
  it("every guide gets one, from its own text (at least 2 min, plausible for 350+ words)", () => {
    for (const p of ALL_CONTENT_PAGES) {
      const min = readingMinutes(p, { places: 0, stops: 0 });
      expect(min, p.pagina).toBeGreaterThanOrEqual(2);
      expect(min, p.pagina).toBeLessThanOrEqual(20);
      expect(editorialWords(p), p.pagina).toBeGreaterThan(0);
    }
  });
  it("places and itinerary stops on the page add time", () => {
    const p = ALL_CONTENT_PAGES[0]!;
    expect(readingMinutes(p, { places: 40, stops: 30 })).toBeGreaterThan(readingMinutes(p, { places: 0, stops: 0 }));
  });
});
