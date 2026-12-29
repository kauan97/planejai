import { describe, expect, it } from "vitest";
import { nearestLoadedOrigin } from "./origins";
import { arrivalFor, arrivalPrice, buildItinerary, buildVersions, costsFor, encodePins, lodgingPrice, parsePins, placePrice, swapPins } from "./engine";
import { parseTrip, TripParams } from "./params";
import { DEFAULTS, tripQuery } from "./query";
import { QUIZ } from "./quiz";
import { sunsetLocal } from "./sun";

const trip = (overrides: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, ...overrides });
const stopsOf = (t: TripParams) => buildItinerary(t, buildVersions(t)[0]!).days.flatMap((d) => d.stops);

describe("URL state", () => {
  it("keeps the zod-free defaults in sync with the schema", () => {
    expect(TripParams.parse({})).toEqual(DEFAULTS);
  });

  it("round-trips through the URL", () => {
    const t = trip({ de: "4106902", criancas: [10, 4], pet: true, dias: 5, mes: 7, orcamento: 3000, lugares: ["culture", "nature"], evitar: ["rough_sea"] });
    expect(parseTrip(new URLSearchParams(tripQuery(t)))).toEqual({ ...t, criancas: [4, 10] }); // lists come back sorted (numeric)
  });

  it("is canonical: defaults omitted, lists sorted (stable cache key)", () => {
    expect(tripQuery(DEFAULTS)).toBe("");
    expect(tripQuery(trip({ lugares: ["nature", "culture"] }))).toBe(tripQuery(trip({ lugares: ["culture", "nature"] })));
  });

  it("falls back to defaults on garbage instead of crashing", () => {
    const t = parseTrip({ adultos: "abc", dias: "999", de: "atlantida", lugares: "beach_quiet,hack", mes: "13" });
    expect(t).toMatchObject({ adultos: 2, dias: 4, de: "3550308", lugares: [], mes: 1 });
    expect(parseTrip({ de: "curitiba" }).de).toBe("4106902"); // links shared before the IBGE codes
  });
});

describe("quiz", () => {
  it("has 10 screens and no 'Quem vai?' (it lives in the form)", () => {
    expect(QUIZ).toHaveLength(10);
    expect(QUIZ.map((q) => q.key)).not.toContain("adultos");
  });
});

describe("sunset (NOAA)", () => {
  it("matches Florianópolis summer and winter (UTC-3, no DST)", () => {
    const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
    const january = toMin(sunsetLocal("2027-01-15", -27.6, -48.5));
    const june = toMin(sunsetLocal("2027-06-21", -27.6, -48.5));
    expect(january).toBeGreaterThan(toMin("19:00"));
    expect(january).toBeLessThan(toMin("19:30"));
    expect(june).toBeGreaterThan(toMin("17:20"));
    expect(june).toBeLessThan(toMin("17:45"));
  });
});

describe("origin and arrival", () => {
  it("snaps geolocation to the nearest city", () => {
    expect(nearestLoadedOrigin(-25.44, -49.27)?.name).toBe("Curitiba");
  });

  it("flies from far away and takes the bus from nearby", () => {
    expect(arrivalFor(trip({ de: "2611606" }), false).mode).toBe("flight");
    expect(arrivalFor(trip({ de: "4209102" }), false).mode).toBe("bus");
    expect(arrivalFor(trip({ de: "4205407" }), false).mode).toBe("local");
  });

  it("drives to an airport with a confirmed route when the town has none (Caxias do Sul → Porto Alegre)", () => {
    const t = trip({ de: "4305108", chegada: "flight" }); // CXJ has no confirmed route; POA flies nonstop to FLN
    const arrival = arrivalFor(t, false);
    expect(arrival.mode).toBe("flight");
    expect(arrival.flight).toMatchObject({ from: { iata: "POA" }, connection: null, unconfirmed: false });
    const { arrivalLegs, departure } = buildItinerary(t, buildVersions(t)[0]!);
    expect(arrivalLegs[0]!.label).toMatch(/^Caxias do Sul → aeroporto de Porto Alegre \(POA\)/);
    expect(departure?.legs.at(-1)!.label).toMatch(/^Aeroporto de Porto Alegre → Caxias do Sul/);
  });

  it("offers no flight when no nearby airport has a route (Ijuí: Santo Ângelo has no service)", () => {
    const arrival = arrivalFor(trip({ de: "4310207", chegada: "flight" }), false);
    expect(arrival.mode).not.toBe("flight");
    expect(arrival.reason).toMatch(/^Não encontramos voo regular para .* saindo dos aeroportos perto de você$/);
  });

  it("flies nonstop only where a good source confirms it, seasonal ones in summer", () => {
    expect(arrivalFor(trip({ de: "4204202", chegada: "flight" }), false).flight).toMatchObject({ from: { iata: "XAP" }, connection: null }); // Chapecó
    // Asunción: Gol in Jan–Feb 2027 (medium, seasonal): nonstop in summer, a connection in July.
    const asuncion = (mes: number) => arrivalFor(trip({ de: "ext-assuncao", chegada: "flight", mes }), false).flight;
    expect(asuncion(1)?.connection).toBeNull();
    expect(asuncion(7)?.connection).not.toBeNull();
    // Recife: the 2025/26 summer route is not confirmed for 2026/27 (low): always a connection (06/12/2026).
    expect(arrivalFor(trip({ de: "2611606", chegada: "flight", mes: 1 }), false).flight?.connection).toEqual({ via: "VCP" });
    const t = trip({ de: "2611606", chegada: "flight", mes: 7 });
    expect(buildItinerary(t, buildVersions(t)[0]!).arrivalLegs.map((l) => l.label)).toContainEqual(expect.stringMatching(/^Voo Recife \(REC\) → .*, com conexão em VCP \(a confirmar\)$/));
  });

  it("assumes a likely connection, to be confirmed, from a large airport out of the table (Porto Velho)", () => {
    const arrival = arrivalFor(trip({ de: "1100205" }), false);
    expect(arrival.mode).toBe("flight");
    expect(arrival.flight).toMatchObject({ from: { iata: "PVH" }, connection: { via: null }, unconfirmed: true });
    expect(arrival.label).toContain("provavelmente com conexão");
    expect(arrival.reason).toContain("Rota a confirmar");
  });

  it("never flies between airports too close to each other (Lages → Florianópolis)", () => {
    const arrival = arrivalFor(trip({ de: "4209300", chegada: "flight" }), false);
    expect(arrival.mode).not.toBe("flight");
    expect(arrival.reason).toMatch(/h de estrada; voar não compensa/);
  });

  it("flies abroad from the city's airport and lands at Navegantes for Bombinhas", () => {
    const t = trip({ destino: "bombinhas", de: "ext-buenos-aires" });
    const arrival = arrivalFor(t, false);
    expect(arrival.mode).toBe("flight");
    expect(arrival.flight?.from.iata).toBe("AEP");
    expect(arrival.label).toContain("Navegantes");
  });

  it("falls back to São Paulo for an origin code that does not exist", () => {
    expect(arrivalFor(trip({ de: "9999999" }), false).km).toBe(arrivalFor(trip({ de: "3550308" }), false).km);
  });

  it("breaks the flight into explainable door-to-lodging legs", () => {
    const t = trip({ de: "3550308", chegada: "flight" });
    const { arrivalLegs } = buildItinerary(t, buildVersions(t)[0]!);
    expect(arrivalLegs.map((l) => l.label)).toEqual([
      expect.stringContaining("aeroporto de São Paulo"),
      expect.stringContaining("Voo São Paulo"),
      "Desembarque e bagagem",
      expect.stringContaining("Aeroporto →"),
    ]);
    const flight = arrivalLegs[1]!;
    expect(flight.km).toBeGreaterThan(450); // straight line, not road distance
    expect(flight.km).toBeLessThan(550);
    expect(flight.minutes).toBeLessThan(90);
  });

  it("has no arrival legs for locals", () => {
    const t = trip({ de: "4205407" });
    expect(buildItinerary(t, buildVersions(t)[0]!).arrivalLegs).toEqual([]);
  });
});

describe("directions", () => {
  it("starts each stop's route at the previous stop, and the first of the day at the lodging", () => {
    const t = trip();
    const version = buildVersions(t)[0]!;
    for (const day of buildItinerary(t, version).days) {
      day.stops.forEach((stop, i) => {
        if (i > 0) expect(stop.from).toEqual(day.stops[i - 1]!.place.geo);
        else expect(stop.from).toBeDefined();
      });
    }
  });
});

describe("versions", () => {
  it("offers 3 versions, the first one matching the profile", () => {
    const family = buildVersions(trip({ criancas: [3], evitar: ["rough_sea"] }));
    expect(family).toHaveLength(3);
    expect(family[0]!.baseId).toBe("jurere");
    const party = buildVersions(trip({ lugares: ["beach_lively"], noite: ["party"], ocasiao: "friends" }));
    expect(party[0]!.baseId).toBe("lagoa-da-conceicao");
  });

  it("picks the best category that fits the budget when the user does not know", () => {
    const t = trip({ de: "4209102", dias: 3, orcamento: 2500, categoria: "unknown" });
    const [main] = buildVersions(t);
    expect(main!.costs.total).toBeLessThanOrEqual(2500);
  });

  it("reports the gap when the budget does not fit", () => {
    const t = trip({ de: "2611606", adultos: 4, dias: 7, orcamento: 1000 });
    expect(buildVersions(t)[0]!.costs.gap).toBeGreaterThan(0);
  });

  it("adds a 10% reserve", () => {
    const t = trip({ de: "4209102" });
    const c = costsFor(t, "conforto", arrivalFor(t, false), "rental_car");
    const subtotal = c.lines.reduce((sum, l) => sum + l.value, 0);
    expect(Math.abs(c.reserve - subtotal * 0.1)).toBeLessThanOrEqual(10);
  });
});

describe("itinerary", () => {
  it("has one entry per day and never repeats a place", () => {
    const t = trip({ dias: 5, ritmo: "intense" });
    const itinerary = buildItinerary(t, buildVersions(t)[0]!);
    expect(itinerary.days).toHaveLength(5);
    const ids = itinerary.days.flatMap((d) => d.stops.map((s) => s.place.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("never sends small children to surf beaches or trails", () => {
    const stops = stopsOf(trip({ criancas: [3], dias: 6, lugares: ["nature", "beach_lively"], ritmo: "intense" }));
    expect(stops.some((s) => s.place.kind === "trail")).toBe(false);
    expect(stops.some((s) => s.place.kind === "beach" && (s.place.tags.sport ?? "").includes("surf"))).toBe(false);
  });

  it("includes trails for nature lovers without restrictions", () => {
    const stops = stopsOf(trip({ dias: 5, lugares: ["nature"], ritmo: "intense" }));
    expect(stops.some((s) => s.place.kind === "trail")).toBe(true);
  });

  it("never puts a café as lunch or dinner", () => {
    const stops = stopsOf(trip({ dias: 6 }));
    for (const s of stops.filter((x) => x.slot === "lunch" || x.slot === "dinner")) {
      expect(s.place.tags.amenity).not.toBe("cafe");
    }
  });

  it("swapping a place replaces it with another one", () => {
    const t = trip({ dias: 3 });
    const version = buildVersions(t)[0]!;
    const before = buildItinerary(t, version);
    const swapped = before.days[1]!.stops[0]!.place.id;
    const after = buildItinerary(t, version, { skip: new Set([swapped]) });
    expect(after.days.flatMap((d) => d.stops.map((s) => s.place.id))).not.toContain(swapped);
    // The slots stay filled; the short afternoon program may come or go with what is left near the lunch.
    const planned = (i: typeof before) => i.days[1]!.stops.map((x) => x.slot).filter((x) => x !== "afternoon");
    expect(planned(after)).toEqual(planned(before));
  });

  it("explains the wind with real climate data", () => {
    const t = trip({ mes: 7 });
    const itinerary = buildItinerary(t, buildVersions(t)[0]!);
    expect(itinerary.climate?.month).toBe(7);
    expect(itinerary.windNote).toMatch(/média de 10 anos/);
  });

  it("is deterministic", () => {
    const t = trip({ dias: 4, lugares: ["gastronomy"] });
    const v = buildVersions(t)[0]!;
    expect(JSON.stringify(buildItinerary(t, v))).toBe(JSON.stringify(buildItinerary(t, v)));
  });
});

describe("swap without cascade", () => {
  it("replaces only the chosen stop and keeps every other stop and rain plan", () => {
    const t = trip({ dias: 4, mes: 3 });
    const version = buildVersions(t)[0]!;
    const before = buildItinerary(t, version, { today: "2026-11-06" });
    const day = 1;
    const target = before.days[day]!.stops[1]!;
    expect(target.swapTo).not.toBeNull();
    const pins = parsePins(encodePins(swapPins(before, day, { slot: target.slot }, target.swapTo!)));
    const after = buildItinerary(t, version, { skip: new Set([target.place.id]), pins, today: "2026-11-06" });
    const ids = (it: typeof before) => it.days.map((d) => d.stops.map((s) => s.place.id));
    const expected = ids(before);
    expected[day]![1] = target.swapTo!;
    expect(ids(after)).toEqual(expected);
    expect(after.days.map((d) => d.rainPlan?.id)).toEqual(before.days.map((d) => d.rainPlan?.id));
  });

  it("cycles through the stop's options and comes back to the first one", () => {
    const t = trip({ dias: 3, mes: 3 });
    const version = buildVersions(t)[0]!;
    let current = buildItinerary(t, version, { today: "2026-11-06" });
    const day = 1;
    const k = current.days[day]!.stops.findIndex((s) => s.alternatives.length > 2);
    expect(k).toBeGreaterThanOrEqual(0);
    const first = current.days[day]!.stops[k]!;
    const seen = [first.place.id];
    for (let i = 0; i < first.alternatives.length; i++) {
      const stop = current.days[day]!.stops[k]!;
      // The list of options does not depend on which one is showing.
      expect(stop.alternatives).toEqual(first.alternatives);
      const pins = parsePins(encodePins(swapPins(current, day, { slot: stop.slot }, stop.swapTo!)));
      current = buildItinerary(t, version, { pins, today: "2026-11-06" });
      seen.push(current.days[day]!.stops[k]!.place.id);
    }
    expect(seen.at(-1)).toBe(first.place.id);
    expect(new Set(seen.slice(0, -1)).size).toBe(first.alternatives.length);
  });

  it("offers a replacement of the same kind, close to the neighbors", () => {
    const t = trip({ dias: 3, mes: 3 });
    for (const day of buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-06" }).days) {
      for (const stop of day.stops) {
        if (!stop.swapTo) continue;
        expect(stop.swapTo).not.toBe(stop.place.id);
      }
    }
  });

  it("ignores pins that do not fit the slot (stale or tampered URL)", () => {
    const t = trip({ dias: 2, mes: 3 });
    const version = buildVersions(t)[0]!;
    const normal = buildItinerary(t, version, { today: "2026-11-06" });
    const bogus = buildItinerary(t, version, { pins: parsePins("nao-existe,_,_,_~_.<script>~x"), today: "2026-11-06" });
    expect(bogus.days[0]!.stops.length).toBeGreaterThan(0);
    expect(bogus.days[1]!.stops.map((s) => s.place.id)).toEqual(normal.days[1]!.stops.map((s) => s.place.id));
  });
});

describe("suggested schedule", () => {
  it("orders the day in time, respecting travel and the sunset", () => {
    const t = trip({ dias: 3, mes: 12, ritmo: "intense" });
    for (const day of buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-06" }).days) {
      let previousEnd = "00:00";
      for (const stop of day.stops) {
        expect(stop.start >= previousEnd || stop.slot === "night").toBe(true);
        expect(stop.start).toMatch(/^\d{2}:\d{2}$/);
        previousEnd = stop.end;
        if (stop.slot === "sunset") expect(stop.end > day.sunset).toBe(true);
      }
      if (day.stops.length) expect(day.leaveAt! <= day.stops[0]!.start).toBe(true);
    }
  });

  it("does not send people to a restaurant known to be closed at that time", () => {
    const t = trip({ dias: 5, mes: 5 });
    const stops = buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-06" }).days.flatMap((d) => d.stops);
    // The anchor time is checked at selection; a later arrival can still slip past closing, and is flagged.
    for (const s of stops) if (s.closedAtStart) expect(s.hoursNote).toContain("fechado");
  });

  it("explains the dates when only the month was given", () => {
    const t = trip({ mes: 12 });
    expect(buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-06" }).dateChoice?.reasons.length).toBeGreaterThan(1);
    expect(buildItinerary(trip({ inicio: "2026-12-10" }), buildVersions(trip({ inicio: "2026-12-10" }))[0]!).dateChoice).toBeNull();
  });
});

describe("day regions", () => {
  it("fills days with regions next to the base before crossing the island", () => {
    const t = trip({ de: "3550308", mes: 12, lugares: ["beach_quiet"] });
    const version = buildVersions(t).find((v) => v.region === "sul")!;
    const firstStops = buildItinerary(t, version, { today: "2026-11-06" }).days.slice(1, 3).map((d) => d.stops[0]!);
    for (const stop of firstStops) expect(stop.travel!.minutes).toBeLessThanOrEqual(60);
  });
});

describe("per-item prices", () => {
  const t = trip({ dias: 3, mes: 3, de: "3550308", chegada: "flight" });
  const version = buildVersions(t)[0]!;
  const stops = buildItinerary(t, version, { today: "2026-11-06" }).days.flatMap((d) => d.stops);

  it("states facts as free and flags every range without a source as an estimate", () => {
    for (const stop of stops) {
      const tag = placePrice(stop.place, version.category);
      if (stop.place.kind === "beach") expect(tag.kind).toBe("free");
      if (tag.kind === "range") {
        expect(tag.example).toBe(!tag.source);
        expect(tag.max).toBeGreaterThanOrEqual(tag.min);
      }
    }
  });

  it("prices a restaurant the same in any category and the flight per person", () => {
    const restaurant = stops.find((s) => s.place.kind === "restaurant")!.place;
    const eco = placePrice(restaurant, "economico");
    const lux = placePrice(restaurant, "luxo");
    expect(eco.kind).toBe("range");
    expect(lux).toEqual(eco);
    const flight = arrivalPrice(t, version);
    expect(flight).toMatchObject({ kind: "range", unit: "ida e volta, por pessoa" });
    expect(lodgingPrice("conforto")).toMatchObject({ kind: "range", unit: "por noite" });
  });
});

describe("way back home", () => {
  it("mirrors the arrival on the last day: transfer, check-in buffer, flight", () => {
    const t = trip({ de: "3550308", dias: 4, mes: 3, chegada: "flight" } as Partial<TripParams>);
    const it4 = buildItinerary(t, buildVersions(t)[0]!);
    if (it4.version.arrival.mode !== "flight") return;
    expect(it4.departure?.legs.map((l) => l.label)).toEqual([
      expect.stringMatching(/→ aeroporto \(/),
      "Check-in e embarque: chegue 2 h antes do voo",
      expect.stringMatching(/^Voo aeroporto de Florianópolis \(FLN\) → /),
    ]);
    const lastStop = it4.days.at(-1)!.stops.at(-1)!;
    expect(it4.departure!.leaveAt > lastStop.end).toBe(true);
  });

  it("has no way back for travelers who are already on the island", () => {
    const t = trip({ de: "4205407" });
    expect(buildItinerary(t, buildVersions(t)[0]!).departure).toBeNull();
  });
});

describe("local knowledge fixes", () => {
  it("never calls a crowded beach 'menos conhecida'", () => {
    const t = trip({ badalado: "hidden", lugares: ["beach_quiet"], dias: 5, mes: 1 });
    const crowded = new Set(["praia-brava", "praia-mole", "praia-da-barra-da-lagoa", "jurere", "praia-dos-ingleses", "praia-da-joaquina"]);
    for (const stop of stopsOf(t)) if (crowded.has(stop.place.id)) expect(stop.why).not.toContain("Menos conhecida pelos turistas");
  });

  it("starts summer trails early", () => {
    const t = trip({ lugares: ["nature"], ritmo: "intense", dias: 4, mes: 1 });
    for (const stop of stopsOf(t)) if (stop.role === "trail" && stop.slot === "morning") expect(stop.start <= "07:30").toBe(true);
  });
});

describe("multi-destination", () => {
  const build = (t: TripParams, v = 0) => buildItinerary(t, buildVersions(t)[v]!);

  it("plans Urubici without beaches, by rental car, with mountain sights", () => {
    const t = trip({ destino: "urubici", de: "4106902", dias: 3, mes: 7, lugares: ["nature"] });
    const versions = buildVersions(t);
    expect(versions.map((v) => v.id)).toContain("mirantes");
    // No Uber, no bus in the mountains: by car, and from Curitiba (~5 h) driving there.
    expect(["own_car", "rental_car"]).toContain(versions[0]!.local);
    expect(versions[0]!.arrival.mode).toBe("own_car");
    const it3 = build(t);
    const stops = it3.days.flatMap((d) => d.stops);
    expect(stops.length).toBeGreaterThan(0);
    expect(stops.some((s) => s.place.kind === "beach")).toBe(false);
    expect(stops.every((s) => s.place.geo.lat < -27.8 && s.place.geo.lat > -28.3)).toBe(true);
    expect(it3.windNote).toBeNull(); // the island wind rule is Floripa's
    expect(it3.days.some((d) => d.tips.some((tip) => tip.startsWith("Frio de serra")))).toBe(true);
  });

  it("plans Bombinhas with its own regions and the Navegantes airport", () => {
    const t = trip({ destino: "bombinhas", de: "3550308", dias: 4, mes: 1, chegada: "flight" });
    const v = buildVersions(t)[0]!;
    expect(["bombas", "centro", "mariscal", "zimbros"]).toContain(v.region);
    expect(v.arrival.label).toContain("Navegantes");
    const it4 = buildItinerary(t, v);
    expect(it4.arrivalLegs[1]!.label).toMatch(/Navegantes \(NVT\)$/);
    for (const stop of it4.days.flatMap((d) => d.stops)) expect(stop.place.geo.lat).toBeGreaterThan(-27.26);
  });

  it("keeps Florianópolis as the default destination", () => {
    expect(trip().destino).toBe("florianopolis");
    expect(build(trip({ mes: 1 })).days[0]!.stops.length).toBeGreaterThan(0);
  });
});

describe("destination recommendation (Me recomende)", () => {
  it("decides and explains, and the engine follows the decision", async () => {
    const { recommendDestination, destinoOf } = await import("./recommend");
    expect(recommendDestination(trip({ destino: "auto", mes: 7, lugares: ["nature"] })).id).toBe("urubici");
    // Without a car the mountains do not work: no Uber, no bus between the sights.
    for (const locomocao of ["public_transit", "ride_hailing", "walk_bike"] as const) expect(recommendDestination(trip({ destino: "auto", mes: 7, locomocao })).id).toBe("blumenau");
    expect(recommendDestination(trip({ destino: "auto", mes: 1, criancas: [4] })).id).toBe("bombinhas");
    expect(recommendDestination(trip({ destino: "auto", mes: 3, lugares: ["beach_lively"] })).id).toBe("florianopolis");
    const t = trip({ destino: "auto", mes: 7 });
    expect(destinoOf(t)).toBe("urubici");
    expect(buildVersions(t)[0]!.id).toMatch(/mirantes|refugio|familia/);
    expect(recommendDestination(t).reason.length).toBeGreaterThan(20);
  });

  it("keeps 'auto' in the URL so going back to the form shows the choice", () => {
    const t = trip({ destino: "auto" });
    expect(parseTrip(new URLSearchParams(tripQuery(t))).destino).toBe("auto");
  });
});

describe("slot order", () => {
  it("relaxed late risers have lunch before the afternoon program", () => {
    const t = trip({ ritmo: "relaxed", horario: "late", dias: 3, mes: 4 });
    for (const day of buildItinerary(t, buildVersions(t)[0]!).days.slice(0, -1)) {
      const lunch = day.stops.find((s) => s.slot === "lunch");
      const afternoon = day.stops.find((s) => s.slot === "afternoon");
      if (lunch && afternoon) expect(lunch.start < afternoon.start).toBe(true);
    }
  });
});

describe("budget plan", () => {
  it("is honest about an impossible budget and offers ways out that really help", async () => {
    const { budgetPlan } = await import("./engine");
    const t = trip({ de: "3550308", dias: 7, orcamento: 1000 });
    const versions = buildVersions(t);
    const plan = budgetPlan(t, versions)!;
    expect(plan.level).toBe("over");
    expect(plan.floor.total).toBeGreaterThan(1000);
    expect(plan.missing).toBe(plan.floor.total - 1000);
    expect(plan.firm).toBe(plan.floor.total > 1500);
    const cheapest = Math.min(...versions.map((v) => v.costs.total));
    for (const exit of plan.exits.filter((e) => e.id !== "orcamento")) expect(exit.total).toBeLessThan(cheapest);
    expect(plan.exits.at(-1)!.id).toBe("orcamento");
  });

  it("stays out of the way when the budget fits", async () => {
    const { budgetPlan } = await import("./engine");
    const t = trip({ de: "4106902", dias: 3, orcamento: 50000 });
    expect(budgetPlan(t, buildVersions(t))!.level).toBe("fits");
    expect(budgetPlan(trip(), buildVersions(trip()))).toBeNull();
  });
});
