import { describe, expect, it } from "vitest";
import { CONTENT_PAGES, findContent, footerAreas, guideCities, guideLinks, HOME_GUIDES, homeGuides, HUB_MIN_PAGES, PLACE_PAGES, RELATED_SAME, relatedPages } from "./pages";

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
    // Bombinhas reached HUB_MIN_PAGES on 02/12/2026; the state pages never get an itinerary link.
    expect(links.bombinhas?.city.href).toBe("/destinos/bombinhas");
    expect(links["santa-catarina"]).toBeUndefined();
    // Balneário Camboriú got its 6 guides on 02/12/2026.
    expect(links["balneario-camboriu"]?.city.href).toBe("/destinos/balneario-camboriu");
  });

  it("footer: one link per city (hub or its /destinos section), never single guides nor the state", () => {
    const areas = footerAreas();
    expect(areas.map((a) => a.href)).toEqual(expect.arrayContaining(["/destinos/florianopolis", "/destinos/urubici", "/destinos/bombinhas"]));
    expect(areas.every((a) => /^\/destinos(\/[a-z-]+|#guias-[a-z-]+)$/.test(a.href))).toBe(true);
    expect(areas.some((a) => a.href.includes("santa-catarina"))).toBe(false);
  });

  it("no duplicated sections: an editorial title never repeats a slider's ('Mais guias de X', 'Perto daqui' once)", () => {
    for (const page of CONTENT_PAGES) {
      const titles = page.blocos.flatMap((b) => ("titulo" in b && b.titulo ? [b.titulo] : []));
      expect(titles.filter((t) => /^(mais guias de |veja também$|nos nossos guias)/i.test(t)), `${page.destino}/${page.pagina}`).toEqual([]);
    }
    for (const place of PLACE_PAGES) {
      expect(place.secoes.filter((x) => /^perto daqui/i.test(x.titulo)).length, `${place.destino}/${place.id}`).toBeLessThanOrEqual(1);
      expect(place.secoes.filter((x) => /^(nos nossos guias|mais guias)/i.test(x.titulo)), `${place.destino}/${place.id}`).toEqual([]);
    }
  });

  it("home guides: every slug exists (a renamed guide must not vanish from the home)", () => {
    expect(homeGuides()).toHaveLength(HOME_GUIDES.length);
  });

  it("'Mais guias': at most 6 guides of the same city and 2 elsewhere; N dias pages link each other first", () => {
    for (const page of CONTENT_PAGES) {
      const { same, other } = relatedPages(page);
      expect(same.length).toBeLessThanOrEqual(RELATED_SAME);
      expect(other.length).toBeLessThanOrEqual(2);
      expect(same.every((p) => p.destino === page.destino && p !== page)).toBe(true);
      expect(other.every((p) => p.destino !== page.destino)).toBe(true);
    }
    expect(relatedPages(findContent("florianopolis", "3-dias")!).same[0]?.pagina).toBe("5-dias");
    expect(relatedPages(findContent("bombinhas", "com-criancas")!).other.map((p) => p.pagina)).toContain("com-criancas");
  });
});
