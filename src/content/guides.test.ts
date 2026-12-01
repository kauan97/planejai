import { describe, expect, it } from "vitest";
import { guideCities, guideLinks, HUB_MIN_PAGES } from "./pages";

describe("guide links", () => {
  it("every city with a guide is in the index; only cities with enough guides have a hub", () => {
    for (const c of guideCities()) expect(c.hub).toBe(c.pages.length >= HUB_MIN_PAGES);
    expect(guideCities().map((c) => c.destino)).toEqual(expect.arrayContaining(["florianopolis", "urubici"]));
  });

  it("the itinerary links the hub, or the only guide of a city without one, and the trail guide", () => {
    const links = guideLinks();
    expect(links.florianopolis?.city.href).toBe("/destinos/florianopolis");
    expect(links.florianopolis?.byKind.trail?.href).toBe("/destinos/florianopolis/trilhas");
    // Urubici reached HUB_MIN_PAGES on 01/12/2026: its link is the hub.
    expect(links.urubici?.city.href).toBe("/destinos/urubici");
    expect(links.urubici?.byKind.trail).toBeUndefined();
    expect(links.bombinhas).toBeUndefined();
  });
});
