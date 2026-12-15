import { describe, expect, it } from "vitest";
import { DESTINATIONS, type DestinationId } from "../data/destinations";
import { localePath, stripLocale } from "../i18n/lang";
import { ui as es } from "../i18n/ui/es";
import { ui as pt } from "../i18n/ui/pt";
import { arrivalPrice, budgetPlan, buildItinerary, buildVersions, lodgingPrice, originOf, placePrice } from "./engine";
import { describeOpeningHours } from "./hours";
import { pickDates } from "./dates";
import { parseTrip, TripParams } from "./params";
import { DEFAULTS, tripQuery } from "./query";
import { coreQuiz, quizFor, tuneQuiz } from "./quiz";
import { destinationData } from "./registry";
import { regionName, TEXT } from "./text";
import { decodeTrip, withLang } from "./trip";

/**
 * Portuguese that must never reach a Spanish screen. Spanish has none of ã, õ, ç; the words are
 * Portuguese-only or spelled differently in Spanish ("você", "não", "ônibus", "praia", "confira").
 */
// Word edges by letter, not \b: \b is ASCII-only, so "com" matched inside the Spanish "común".
const PORTUGUESE = /ã|õ|ç|(?<!\p{L})(você|vocês|não|nao|com|para o|ônibus|praia|praias|passeio|trilha|hospedagem|chegada|saída|horário|confira|perto|gratuito|noite|dias úteis|roteiro|aqui|até|mais|lugar coberto|ficar)(?!\p{L})/iu;

/** Names are names in any language: places, neighborhoods, regions, origin cities, airports. */
function namesOf(destino: DestinationId): string[] {
  const data = destinationData(destino);
  const places = Object.values(data.places).flat().map((p) => p.name);
  const regions = Object.keys(DESTINATIONS[destino].regions).flatMap((id) => [regionName("es", destino, id), regionName("pt", destino, id)]);
  return [...places, ...data.sweets.map((x) => x.name), ...data.neighborhoods.map((n) => n.name), ...regions, "Pântano do Sul", "Santo Antônio", "Quatro Ilhas", "José Amândio", "Águas Brancas", "Joaquina", "Solidão", "Costa da Lagoa"]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
}

const stripNames = (text: string, names: string[]) => names.reduce((s, n) => s.split(n).join("·"), text);

/** Every sentence the engine wrote for a trip (versions, budget, itinerary, prices). */
function engineText(t: TripParams): string[] {
  const versions = buildVersions(t);
  const out: string[] = [];
  const plan = budgetPlan(t, versions);
  if (plan) out.push(...plan.exits.map((e) => e.label), ...plan.floor.lines.flatMap((l) => [l.label, l.detail]));
  for (const v of versions) {
    out.push(v.title, v.pitch, ...v.reasons, v.arrival.label, v.arrival.reason, ...v.costs.lines.flatMap((l) => [l.label, l.detail]));
    const it = buildItinerary(t, v, { today: "2026-11-30" });
    out.push(...it.warnings, it.windNote ?? "", it.seasonNote ?? "", ...it.notices.map((n) => n.text), ...(it.dateChoice?.reasons ?? []), ...it.arrivalLegs.map((l) => l.label), ...(it.departure?.legs.map((l) => l.label) ?? []));
    out.push(lodgingPrice(v.category, "es").kind === "range" ? (lodgingPrice(v.category, "es") as { unit: string }).unit : "");
    const arrival = arrivalPrice(t, v);
    if (arrival?.kind === "range") out.push(arrival.unit);
    for (const d of it.days) {
      out.push(d.title, d.weekday, ...d.tips);
      for (const s of d.stops) {
        out.push(...s.why, ...s.notes, s.hoursNote);
        const price = placePrice(s.place, v.category, "es");
        out.push(price.kind === "range" ? price.unit : price.label);
      }
    }
  }
  return out.filter(Boolean);
}

const es_ = (overrides: Partial<TripParams>): TripParams => ({ ...DEFAULTS, de: "ext-buenos-aires", ...overrides, lang: "es" });

describe("Spanish engine (E1)", () => {
  const trips: [string, TripParams][] = [
    ["Floripa, couple, first time, summer", es_({ dias: 4, mes: 1, conhece: "first_time", lugares: ["beach_lively", "gastronomy"], noite: ["live_music"] })],
    ["Floripa, family with a baby, vegetarian", es_({ criancas: [1, 5], mes: 2, restricoes: ["vegetarian"], ritmo: "relaxed" })],
    ["Floripa, proposal, hidden places, from Córdoba", es_({ de: "ext-cordoba", ocasiao: "proposal", badalado: "hidden", lugares: ["nature"], mes: 3 })],
    ["Floripa, bus from São Paulo, tight budget", es_({ de: "3550308", chegada: "bus", orcamento: 900, dias: 5 })],
    ["Floripa, local trip", es_({ de: "4205407", mes: 7 })],
    ["Bombinhas, family, own car from Porto Alegre", es_({ destino: "bombinhas", de: "4314902", chegada: "own_car", criancas: [4], mes: 1 })],
    ["Urubici, winter, honeymoon, rental car", es_({ destino: "urubici", mes: 7, ocasiao: "honeymoon", ritmo: "intense", noite: ["party"] })],
    ["Recommend me, winter", es_({ destino: "auto", mes: 6, lugares: ["nature"] })],
  ];

  for (const [name, trip] of trips) {
    it(`writes no Portuguese: ${name}`, () => {
      const names = namesOf(trip.destino === "auto" ? "urubici" : trip.destino);
      const origin = originOf(trip).name;
      // Longest first, so "Praia de Bombinhas" goes before "Bombinhas".
      const all = [...names, origin, "São Paulo", "Porto Alegre", "Florianópolis", "Bombinhas", "Urubici", "Floripa"].sort((a, b) => b.length - a.length);
      const leaks = engineText(trip)
        .map((text) => stripNames(text, all))
        .filter((text) => PORTUGUESE.test(text));
      expect(leaks).toEqual([]);
    });
  }

  it("catches Portuguese (control: the same trip in Portuguese must fail the check)", () => {
    const trip = { ...trips[0]![1], lang: "pt" as const };
    const names = namesOf("florianopolis");
    expect(engineText(trip).filter((text) => PORTUGUESE.test(stripNames(text, names))).length).toBeGreaterThan(10);
  });

  it("keeps the facts: same versions, prices and stops in both languages", () => {
    const base = es_({ dias: 3, mes: 1 });
    const inPt = buildVersions({ ...base, lang: "pt" });
    const inEs = buildVersions(base);
    expect(inEs.map((v) => [v.id, v.baseId, v.costs.total, v.arrival.mode])).toEqual(inPt.map((v) => [v.id, v.baseId, v.costs.total, v.arrival.mode]));
    const stops = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-30" }).days.flatMap((d) => d.stops.map((s) => `${s.place.id}@${s.start}`));
    expect(stops(base)).toEqual(stops({ ...base, lang: "pt" }));
  });

  it("leaves the Portuguese drafts out: reasons come from the rules, no description", () => {
    const t = es_({ dias: 3, mes: 1 });
    const itinerary = buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-30" });
    expect(itinerary.days.flatMap((d) => d.stops).every((s) => s.description === null)).toBe(true);
  });

  it("describes opening hours in Spanish", () => {
    expect(describeOpeningHours("Tu-Su 12:00-21:00", "es")).toBe("de martes a domingo, de 12 h a 21 h");
    expect(describeOpeningHours("Mo-Sa 18:00-24:00; Su off", "es")).toBe("de lunes a sábado, de 18 h a medianoche");
    expect(describeOpeningHours("24/7", "es")).toBe("todos los días, las 24 horas");
    expect(describeOpeningHours("Tu-Su 12:00-21:00")).toBe("de terça a domingo, das 12h às 21h");
  });

  it("explains the dates in Spanish", () => {
    const climate = destinationData("florianopolis").climate;
    const reasons = pickDates(2, 4, climate, "2026-11-30", "es").reasons;
    expect(reasons.length).toBeGreaterThan(1);
    expect(reasons.filter((r) => PORTUGUESE.test(stripNames(r, ["Carnaval"])))).toEqual([]);
  });
});

describe("Spanish quiz", () => {
  it("translates every title, subtitle and option of every destination", () => {
    for (const d of ["florianopolis", "bombinhas", "urubici", "auto"] as const) {
      const ptQuiz = quizFor(d, "pt");
      const esQuiz = quizFor(d, "es");
      expect(esQuiz.map((q) => q.key)).toEqual(ptQuiz.map((q) => q.key));
      esQuiz.forEach((q, i) => {
        expect(q.title).not.toBe(ptQuiz[i]!.title);
        expect(q.options.map((o) => o.value)).toEqual(ptQuiz[i]!.options.map((o) => o.value));
        const text = [q.title, q.subtitle ?? "", ...q.options.flatMap((o) => [o.label, o.hint ?? ""])].map((s) => stripNames(s, ["Florianópolis", "Bombinhas", "Urubici", "Lagoinha do Leste", "Naufragados"]));
        expect(text.filter((s) => PORTUGUESE.test(s))).toEqual([]);
      });
    }
    expect(coreQuiz("florianopolis", "es")).toHaveLength(4);
    expect(tuneQuiz("urubici", "es").find((q) => q.key === "locomocao")!.title).toBe("¿Cómo te vas a mover en Urubici?");
  });
});

/** Calls every function of the dictionary with placeholder arguments and returns all the strings. */
function allStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") out.push(value);
  else if (typeof value === "function") {
    for (const args of [["X", "X", "X", "X", "X", "X"], [2, 3, 2, 2, 2, 2]]) {
      try {
        out.push(String((value as (...a: unknown[]) => unknown)(...args)));
      } catch {
        // Wrong placeholder type for this function: the other set covers it.
      }
    }
  } else if (Array.isArray(value)) value.forEach((v) => allStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => allStrings(v, out));
  return out;
}

describe("Spanish interface text", () => {
  it("has no Portuguese left", () => {
    const allowed = ["São Paulo, SP", "Planeja", "Uber / 99"];
    const leaks = allStrings(es)
      .map((s) => stripNames(s, ["Florianópolis", "Bombinhas", "Urubici", "São Joaquim", "Bom Jardim", "Roteiro SC", "roteirosc.com.br", "São Paulo"]))
      .filter((s) => !allowed.includes(s) && PORTUGUESE.test(s));
    expect(leaks).toEqual([]);
  });

  it("is a full translation: no Spanish string equal to a long Portuguese one", () => {
    const ptStrings = new Set(allStrings(pt).filter((s) => s.length > 12));
    const same = allStrings(es).filter((s) => ptStrings.has(s) && !/^[^a-záéíóú]*$/i.test(s));
    // Same words in both languages, checked by hand.
    const sameInBoth = ["© OpenStreetMap", " · Foursquare", " · Instagram ", "Usar tema claro", "São Paulo, SP", "Reserva para imprevistos (10%)", "Total estimado", "Destino recomendado", "a confirmar"];
    expect(same.filter((s) => !s.startsWith("Florianópolis ·") && !s.startsWith("Clima típico de") && !sameInBoth.includes(s))).toEqual([]);
  });

  it("keeps the engine dictionaries in step (months, weekdays, holidays)", () => {
    expect(TEXT.es.months).toHaveLength(12);
    expect(TEXT.es.weekdays).toHaveLength(7);
    expect(Object.keys(TEXT.es.dates.holidays).sort()).toEqual(Object.keys(TEXT.pt.dates.holidays).sort());
    expect(Object.keys(TEXT.es.beachAccess).sort()).toEqual(Object.keys(TEXT.pt.beachAccess).sort());
  });
});

describe("language in the URL state", () => {
  it("comes from the route, never from the query string", () => {
    const t = withLang(decodeTrip({ dias: "3" }), "es");
    expect(t.lang).toBe("es");
    expect(tripQuery(t)).toBe("dias=3");
    expect(parseTrip({ lang: "es" }).lang).toBe(decodeTrip({ lang: "es" }).lang);
    expect(TripParams.parse({}).lang).toBe("pt");
  });

  it("maps paths to the Spanish prefix and back", () => {
    expect(localePath("es", "/roteiro")).toBe("/es/roteiro");
    expect(localePath("pt", "/roteiro")).toBe("/roteiro");
    expect(stripLocale("/es/viagens")).toBe("/viagens");
    expect(stripLocale("/es")).toBe("/");
    expect(stripLocale("/planejar")).toBe("/planejar");
  });
});
