/**
 * The PDF review of 07/12/2026 (ux, product and travel critics + 11 personas): what the engine must keep fixed.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { DESTINATION_IDS, type DestinationId } from "../data/destinations";
import type { Candidate } from "../data/schemas";
import { tripBrief } from "./brief";
import { loadDestination, loadOrigins } from "./data";
import { budgetFit, buildItinerary, buildVersions, exampleRange, itineraryCosts, type Itinerary } from "./engine";
import { isOpenAt, parseOpeningHours } from "./hours";
import { localFactsOf } from "./local-facts";
import { parseTrip } from "./params";
import { isPresentable } from "./quality";
import { textOf } from "./text";

beforeAll(async () => {
  for (const id of DESTINATION_IDS) await loadDestination(id);
  await loadOrigins();
});

const CASES: Record<string, string> = {
  bc3gen: "destino=balneario-camboriu&de=4305108&dias=5&mes=7&adultos=2&criancas=5,8&idosos=2&categoria=conforto&orcamento=12000&chegada=own_car&lugares=nature,gastronomy&ritmo=relaxed&noite=early_night&evitar=hard_trails,queues",
  proposal: "destino=florianopolis&de=3509502&dias=5&mes=4&adultos=2&categoria=conforto&orcamento=8000&chegada=flight&lugares=nature,gastronomy,beach_quiet&ritmo=balanced&noite=sunset_drinks&ocasiao=proposal",
  baby: "destino=florianopolis&de=3550308&dias=5&mes=3&adultos=2&criancas=0&categoria=conforto&chegada=flight&lugares=beach_quiet&ritmo=relaxed&noite=early_night&ocasiao=first_trip_with_baby&evitar=rough_sea,hard_trails,early_wake_up",
  wheelchair: "destino=florianopolis&de=4106902&dias=4&mes=11&adultos=3&mobilidade=1&categoria=conforto&chegada=own_car&lugares=gastronomy,culture,beach_quiet&ritmo=relaxed&noite=early_night&evitar=hard_trails,dirt_roads",
  argentines: "destino=florianopolis&de=ext-buenos-aires&dias=10&mes=1&adultos=2&criancas=8,12&categoria=conforto&chegada=own_car&lugares=beach_lively,gastronomy&ritmo=balanced&noite=live_music",
  frost: "destino=urubici&de=3550308&dias=4&mes=7&adultos=2&categoria=conforto&orcamento=7500&chegada=flight&locomocao=rental_car&lugares=nature,gastronomy&ritmo=relaxed&noite=early_night",
  busSenior: "destino=urubici&de=4205407&dias=4&mes=6&adultos=1&categoria=economico&chegada=bus&lugares=gastronomy,nature&ritmo=relaxed&noite=early_night&evitar=hard_trails,dirt_roads,early_wake_up",
  pregnant: "destino=auto&de=3550308&dias=4&adultos=2&gest=1&feriado=1&sol=1&meses=1,2,3,4,5,6&mes=5&inicio=2027-05-27&lugares=beach_quiet",
};
const run = (q: string) => {
  const trip = parseTrip(Object.fromEntries(new URLSearchParams(q)));
  const it = buildItinerary(trip, buildVersions(trip)[0]!, { today: "2026-12-07" });
  return { trip, it };
};
const all = () => Object.entries(CASES).map(([id, q]) => ({ id, ...run(q) }));
const stops = (it: Itinerary) => it.days.flatMap((d) => d.stops);

describe("budget verdict from the range's top", () => {
  it("fits only when the dear end fits; maybe when only the midpoint does; over above it", () => {
    const total = 11680;
    const [, top] = exampleRange(total);
    expect(budgetFit(total, 12000)).toEqual({ kind: "maybe", overTop: top - 12000 });
    expect(budgetFit(total, top + 100)).toEqual({ kind: "fits", slack: 100 });
    expect(budgetFit(total, 11000)).toEqual({ kind: "over", gap: 680 });
    expect(budgetFit(total, undefined)).toBeNull();
  });
  it("names the stops without a price (Beto Carrero), never counting them as R$ 0 silently", () => {
    const { trip, it: itin } = run(CASES.bc3gen!);
    const costs = itineraryCosts(trip, itin);
    if (stops(itin).some((s) => s.place.id === "beto-carrero-world")) expect(costs.unpriced).toContain("Beto Carrero World");
    expect(costs.unpriced.length).toBe(new Set(costs.unpriced).size);
  });
});

describe("engine fixes", () => {
  it("a day's title is never a restaurant or a bar", () => {
    for (const { id, it: itin } of all())
      for (const d of itin.days.slice(1)) {
        const named = d.stops.find((s) => s.place.name === d.title);
        expect(named && (named.place.kind === "restaurant" || named.place.kind === "bar"), `${id} dia ${d.number}: ${d.title}`).toBeFalsy();
      }
  });
  it("a meal never says 'do passeio da manhã' on a day without a morning", () => {
    const morning = textOf("pt").why.kmFrom(1, true).replace(/^A 1 km /, "");
    for (const { id, it: itin } of all())
      for (const d of itin.days)
        d.stops.forEach((s, i) => {
          if (s.why.some((w) => w.endsWith(morning))) expect(d.stops[i - 1]?.slot, `${id} dia ${d.number}`).toBe("morning");
        });
  });
  it("a tip said word for word is not repeated on later days", () => {
    for (const { id, it: itin } of all()) {
      const tips = itin.days.flatMap((d) => d.tips);
      expect(tips.length, id).toBe(new Set(tips).size);
    }
  });
  it("one curated note per subject on a stop (the Corvo Branco road said once)", () => {
    for (const { id, it: itin } of all())
      for (const s of stops(itin)) {
        const roads = s.notes.map((n) => n.match(/\b(?:SC|BR)-\d+/)?.[0]).filter(Boolean);
        expect(roads.length, `${id} ${s.place.name}`).toBe(new Set(roads).size);
      }
  });
  it("a stop ends by the place's closing time when the hours are known", () => {
    for (const { id, it: itin } of all())
      for (const d of itin.days) {
        const weekday = new Date(`${d.date}T12:00:00Z`).getUTCDay();
        for (const s of d.stops) {
          const hours = s.place.tags.opening_hours ? parseOpeningHours(s.place.tags.opening_hours) : null;
          if (!hours || s.closedAtStart || s.place.kind === "beach" || s.place.kind === "trail" || !s.start) continue;
          const [h, m] = s.end.split(":").map(Number);
          if (isOpenAt(hours, weekday, s.start.split(":").map(Number).reduce((a, b) => a * 60 + b)) !== true) continue;
          expect(isOpenAt(hours, weekday, h! * 60 + m! - 1), `${id} ${s.place.name} ${s.start}-${s.end}`).not.toBe(false);
        }
      }
  });
  it("a beach reached only by boat or trail says the road time stops at the pier or trailhead", () => {
    const note = textOf("pt").notes.accessCrossing;
    for (const { trip, it: itin } of all()) {
      const F = localFactsOf(trip.destino === "auto" ? "bombinhas" : (trip.destino as DestinationId));
      for (const s of stops(itin)) if (F.beachAccess[s.place.id]) expect(s.notes).toContain(note);
    }
  });
  it("a tasting on a car trip tells who drives not to drink", () => {
    const note = textOf("pt").notes.driver;
    for (const { it: itin } of all())
      for (const s of stops(itin))
        if ((s.role === "winery" || s.role === "brewery") && (itin.version.local === "rental_car" || itin.version.local === "own_car")) expect(s.notes).toContain(note);
  });
  it("a wheelchair user gets no surf or rough-sea beach, and the warning up front", () => {
    const { it: itin } = run(CASES.wheelchair!);
    const F = localFactsOf("florianopolis");
    for (const s of stops(itin)) {
      expect(F.rough.has(s.place.id), s.place.name).toBe(false);
      expect((s.place.tags.sport ?? "").includes("surf"), s.place.name).toBe(false);
    }
    expect(itin.warnings[0]).toBe(textOf("pt").warnings.mobility);
  });
  it("a bus trip to a car-only town says the car is an assumption", () => {
    const { it: itin } = run(CASES.busSenior!);
    expect(itin.version.local).toBe("rental_car");
    expect(itin.warnings).toContain(textOf("pt").warnings.busNeedsCar("Urubici"));
  });
  it("delivery-only kitchens are never shown", () => {
    const base = { id: "x", kind: "restaurant", region: "centro", tags: {}, geo: { lat: 0, lng: 0 } } as unknown as Candidate;
    expect(isPresentable({ ...base, name: "Top Burguer Urubici Delivery" })).toBe(false);
    expect(isPresentable({ ...base, name: "Casa X", tags: { delivery: "only" } } as unknown as Candidate)).toBe(false);
    expect(isPresentable({ ...base, name: "Casarão" })).toBe(true);
    for (const { it: itin } of all()) for (const s of stops(itin)) expect(s.place.name).not.toMatch(/\bdelivery\b/i);
  });
});

describe("trip brief (PDF cover)", () => {
  it("says why the destination, the holiday and the sun ask, and each ask with its days", () => {
    const { trip, it: itin } = run(CASES.pregnant!);
    const B = textOf("pt").brief;
    const brief = tripBrief(trip, itin);
    expect(brief.why[0]).toMatch(/^Por que Bombinhas:/);
    expect(brief.why.some((w) => w.startsWith("Feriado: Corpus Christi (27/05)"))).toBe(true);
    expect(brief.why.some((w) => w.startsWith("Você pediu sol"))).toBe(true);
    expect(brief.asks.find((a) => a.text.startsWith(B.labels.beach_quiet))?.ok).toBe(true);
    expect(brief.asks.some((a) => a.text === B.gest)).toBe(true);
  });
  it("live music is said honestly, never as covered", () => {
    const { trip, it: itin } = run(CASES.argentines!);
    expect(tripBrief(trip, itin).asks).toContainEqual({ text: textOf("pt").brief.liveMusic, ok: false });
  });
  it("the proposal and the sunsets show on their days", () => {
    const { trip, it: itin } = run(CASES.proposal!);
    const brief = tripBrief(trip, itin);
    expect(brief.asks.find((a) => a.text.startsWith("Pedido de casamento"))?.ok).toBe(true);
    expect(brief.asks.find((a) => a.text.startsWith("Pôr do sol"))?.ok).toBe(true);
  });
});
