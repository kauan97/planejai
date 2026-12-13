import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS } from "../data/destinations";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions, cuisineIs, placePrice, type Itinerary } from "./engine";
import { localFactsOf } from "./local-facts";
import type { TripParams } from "./params";
import { DEFAULTS, tripQuery } from "./query";
import { decodeTrip } from "./trip";

const ORIGINS = ["3550308", "3304557", "3106200", "4106902", "4314902", "5300108", "4209102", "4204202", "3509502", "4113700"];
const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, ...over });
const build = (t: TripParams): Itinerary => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" });
const meals = (it: Itinerary) => it.days.flatMap((d) => d.stops.filter((s) => s.role === "meal"));
const ids = (it: Itinerary) => meals(it).map((s) => s.place.id).join();

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

describe("restaurants drawn among almost equal ones (docs/desenho-variedade-restaurantes.md)", () => {
  it("the same link always gives the same itinerary", () => {
    for (const destino of DESTINATION_IDS) {
      const t = trip({ destino });
      expect(ids(build(decodeTrip(new URLSearchParams(tripQuery(t)))))).toBe(ids(build(t)));
    }
  });

  it("similar trips from ten cities do not get the same meals", () => {
    for (const destino of DESTINATION_IDS) {
      const different = new Set(ORIGINS.map((de) => ids(build(trip({ destino, de })))));
      expect(different.size, destino).toBeGreaterThanOrEqual(8);
    }
  });

  it("the pace does not change the draw: the first lunch or dinner that both trips share stays", () => {
    const a = new Set(ids(build(trip({ destino: "florianopolis", ritmo: "any" }))).split(","));
    const b = ids(build(trip({ destino: "florianopolis", gratis: "free" }))).split(",");
    expect(b.filter((id) => a.has(id)).length).toBeGreaterThanOrEqual(b.length / 2);
  });

  it("the city's dish and an avoided cuisine keep their weight", () => {
    const dish = localFactsOf("bombinhas").signatureCuisine!;
    for (const de of ORIGINS) {
      const places = meals(build(trip({ destino: "bombinhas", de }))).map((s) => s.place);
      expect(places.some((p) => dish.test(p.tags.cuisine ?? "")), de).toBe(true);
      const noPizza = meals(build(trip({ destino: "florianopolis", de, semcozinha: ["pizza_pasta"] }))).map((s) => s.place);
      expect(noPizza.filter((p) => cuisineIs(p, "pizza_pasta")).map((p) => p.id), de).toEqual([]);
    }
  });

  it("a curated reason opens the list and replaces the kind-of-food line, in Portuguese only", () => {
    const curated = (lang: "pt" | "es") =>
      ORIGINS.flatMap((de) => meals(build(trip({ destino: "garopaba", de, lang })))).filter((s) => s.place.tags["roteirosc:why"]);
    expect(curated("pt").length).toBeGreaterThan(0);
    for (const s of curated("pt")) {
      expect(s.why.includes(s.place.tags["roteirosc:why"]!), s.place.id).toBe(true);
      expect(s.why.some((w) => w.startsWith("Cozinha:")), s.place.id).toBe(false);
    }
    for (const s of curated("es")) expect(s.why, s.place.id).not.toContain(s.place.tags["roteirosc:why"]);
  });

  it("no açaí shop as a meal, and the kind of food never shows a raw English value", () => {
    for (const destino of DESTINATION_IDS)
      for (const de of ORIGINS)
        for (const s of meals(build(trip({ destino, de, criancas: [3, 8] })))) {
          expect(s.place.name, `${destino} ${de}`).not.toMatch(/a[cç]a[ií](go|teria|ts)?\b/i);
          expect(s.why.find((w) => w.startsWith("Cozinha:")) ?? "", s.place.id).not.toMatch(/german|asian|thai|grill|breakfast|coffee|_/);
        }
  });

  it("a luxury trip dines at curated houses instead of having no dinner", () => {
    for (const destino of ["balneario-camboriu", "bombinhas"] as const) {
      const it = build(trip({ destino, categoria: "luxo", ocasiao: "honeymoon", dias: 4, mes: 5 }));
      for (const d of it.days.slice(1, -1)) expect(d.stops.some((s) => s.slot === "dinner"), `${destino} ${d.date}`).toBe(true);
    }
  });

  it("the city's dish fills about half of the days, not every meal", () => {
    const dish = localFactsOf("urubici").signatureCuisine!;
    for (const de of ORIGINS) {
      const places = meals(build(trip({ destino: "urubici", de, dias: 5 }))).map((s) => s.place);
      expect(places.filter((p) => dish.test(p.tags.cuisine ?? "")).length, de).toBeLessThan(places.length - 1);
    }
  });

  it("no dinner at a house that closes right after, nor in the other town hours after the last visit", () => {
    for (const de of ORIGINS) {
      const it = build(trip({ destino: "blumenau", de }));
      for (const d of it.days) {
        const dinner = d.stops.find((s) => s.slot === "dinner");
        if (!dinner) continue;
        if (dinner.start === "20:30") expect(dinner.place.id, de).not.toBe("currywurst"); // closes at 21h
        if (d.stops.length > 1 && !d.stops.some((s) => s.slot === "sunset" || s.fullDay)) expect(dinner.place.region, `${de} ${d.date}`).not.toBe("pomerode");
      }
    }
  });

  it("with nothing between lunch and dinner, the dinner is near the lodging, not where the morning was", () => {
    const it = build(trip({ destino: "garopaba", dias: 4, mes: 5, idosos: 2, ritmo: "relaxed" }));
    const far = it.days.filter((d) => !d.stops.some((s) => s.slot === "afternoon" || s.slot === "sunset")).flatMap((d) => d.stops.filter((s) => s.slot === "dinner"));
    expect(far.length).toBeGreaterThan(0);
    for (const s of far) expect(Math.hypot((s.place.geo.lat - it.baseGeo.lat) * 111, (s.place.geo.lng - it.baseGeo.lng) * 98), s.place.id).toBeLessThan(8);
  });

  it("no hot dog stand or bakery for dinner, and never two units of the same house", () => {
    for (const de of ORIGINS) {
      const places = meals(build(trip({ destino: "balneario-camboriu", de, dias: 6 })));
      expect(places.filter((m) => m.slot === "dinner" && /dog\b|padaria|lanchonete/i.test(m.place.name)).map((m) => m.place.id), de).toEqual([]);
      expect(places.filter((m) => /casa do camar/i.test(m.place.name)).length, de).toBeLessThanOrEqual(1);
    }
  });

  it("\"Trocar\" offers other places, never the one showing", () => {
    for (const s of meals(build(trip({ destino: "garopaba" })))) expect(s.swapTo).not.toBe(s.place.id);
  });
});

describe("snacks and coffee shops, and the example itinerary of a guide (13/12/2026)", () => {
  const coffee = /havanna|coffee|cafeteria|confeitaria/i;
  it("no coffee shop for dinner and no hot dog stand drawn for lunch in the cities with many houses", () => {
    for (const destino of ["florianopolis", "balneario-camboriu", "blumenau"] as const)
      for (const de of ORIGINS)
        for (const dias of [3, 5]) {
          const all = meals(build(trip({ destino, de, dias, criancas: [6, 9] })));
          expect(all.filter((s) => s.slot === "dinner" && coffee.test(s.place.name)).map((s) => s.place.name), `${destino} ${de}`).toEqual([]);
          expect(all.filter((s) => /\bdog\b/i.test(s.place.name)).map((s) => s.place.name), `${destino} ${de}`).toEqual([]);
        }
  });

  it("without the draw, the origin of a neighbor town does not change the meals", () => {
    const at = (de: string) => {
      const t = trip({ destino: "bombinhas", de, chegada: "own_car" });
      return ids(buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09", noDraw: true }));
    };
    expect(at("4106902")).toBe(at("4113700"));
  });

  it("every guide's example itinerary has no snack bar for dinner", async () => {
    const { ALL_CONTENT_PAGES } = await import("../content/pages");
    const { exampleTrip } = await import("../content/guide-minutes");
    const guides = ALL_CONTENT_PAGES.flatMap((p) => p.blocos.flatMap((b) => (b.tipo === "roteiro" ? [{ p, b }] : [])));
    expect(guides.length).toBeGreaterThanOrEqual(6);
    for (const { p, b } of guides) {
      const dinners = meals(exampleTrip(p.destino as never, b).itinerary).filter((s) => s.slot === "dinner");
      expect(dinners.map((s) => s.place.name).filter((n) => /lanche|\bdog\b|padaria/i.test(n) || coffee.test(n)), `${p.destino}/${p.pagina}`).toEqual([]);
    }
  });
});

describe("\"Por que aqui?\" only with a real reason (tech lead, 13/12/2026)", () => {
  it("a bare distance never follows another reason, and kind of food and distance share one line", () => {
    for (const destino of DESTINATION_IDS)
      for (const de of ORIGINS)
        for (const s of meals(build(trip({ destino, de })))) {
          expect(s.why.length, s.place.id).toBeGreaterThan(0);
          expect(s.why.slice(1).filter((w) => /^A [\d,]+ km /.test(w)), s.place.id).toEqual([]);
          const kind = s.why.find((w) => w.startsWith("Cozinha:"));
          if (kind) expect(kind, s.place.id).toMatch(/ · a .*km /);
        }
  });
});

describe("no planned meal is left empty (13/12/2026)", () => {
  const GROUPS: Partial<TripParams>[] = [{}, { criancas: [4, 9] }, { idosos: 2 }, { categoria: "luxo", ocasiao: "honeymoon" }, { categoria: "economico" }];
  it("every version of every city has lunch and dinner on the days that plan them", () => {
    const empty: string[] = [];
    for (const destino of DESTINATION_IDS)
      for (const over of GROUPS)
        for (const mes of [1, 4, 7])
          for (const dias of [3, 5]) {
            const t = trip({ destino, mes, dias, ...over });
            for (const v of buildVersions(t))
              for (const d of buildItinerary(t, v, { today: "2026-11-09" }).days)
                for (const slot of ["lunch", "dinner"] as const)
                  if (d.slots.includes(slot) && !d.stops.some((s) => s.slot === slot || (slot === "lunch" && s.fullDay))) empty.push(`${destino} ${v.id} ${JSON.stringify(over)} mês ${mes}, dia ${d.number} de ${dias}: ${slot}`);
          }
    expect(empty).toEqual([]);
  }, 60_000);

  it("a meal found farther away is not flagged as outside our suggestions after a swap", async () => {
    const { pinsOf } = await import("./engine");
    const t = trip({ destino: "urubici", dias: 5, mes: 1 });
    const v = buildVersions(t).find((x) => x.id === "refugio")!;
    const first = buildItinerary(t, v, { today: "2026-11-09" });
    const again = buildItinerary(t, v, { today: "2026-11-09", pins: pinsOf(first) });
    expect(ids(again)).toBe(ids(first));
    const outside = /^Escolha sua, fora das nossas/;
    expect(meals(again).flatMap((s) => s.notes).filter((n) => outside.test(n))).toEqual([]);
  });
});

describe("price and distance of a meal (travel-critic, 13/12/2026)", () => {
  it("the luxury range only on a place reviewed as luxury; a snack bar stays cheap", () => {
    const luxury = placePrice({ kind: "restaurant", id: "sem-rascunho", name: "Restaurante X", tags: {} } as never, "luxo");
    const comfort = placePrice({ kind: "restaurant", id: "sem-rascunho", name: "Restaurante X", tags: {} } as never, "conforto");
    const snack = placePrice({ kind: "restaurant", id: "sem-rascunho", name: "Joca's Lanches", tags: {} } as never, "conforto");
    expect(luxury).toEqual(comfort);
    expect(snack.kind === "range" && comfort.kind === "range" && snack.max < comfort.max).toBe(true);
  });

  it("on a lighter day, lunch is by the morning's beach", () => {
    const t = trip({ destino: "florianopolis", de: "4314902", dias: 6, criancas: [4, 9], categoria: "economico", chegada: "own_car", lugares: ["beach_quiet", "nature"] });
    const light = build(t).days.filter((d) => d.light);
    expect(light.length).toBeGreaterThan(0);
    for (const s of light.flatMap((d) => d.stops.filter((x) => x.slot === "lunch"))) expect(s.travel?.km ?? 0, s.place.id).toBeLessThanOrEqual(7.8);
  });
});

describe("one warning on the card", () => {
  it("what is only good to know never comes before another note", async () => {
    const { textOf } = await import("./text");
    const X = textOf("pt");
    for (const destino of DESTINATION_IDS)
      for (const s of build(trip({ destino, dias: 6, cozinha: ["japanese"], lugares: ["gastronomy"] })).days.flatMap((d) => d.stops)) {
        const minor = s.notes.map((n) => n === X.notes.driver || n === X.notes.farDinner);
        expect([...minor].sort((a, b) => Number(a) - Number(b)), s.place.id).toEqual(minor);
      }
  });
});
