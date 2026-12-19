import { beforeAll, describe, expect, it } from "vitest";
import { loadDestination, loadOrigins } from "./data";
import { buildItinerary, buildVersions } from "./engine";
import { readFileSync, readdirSync } from "node:fs";
import { borderNotices, borderRoute, originById, originCountry, registerOriginIndex, searchOrigins } from "./origins";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const trip = (over: Partial<TripParams>): TripParams => ({ ...DEFAULTS, dias: 7, mes: 1, lang: "es", ...over });
const build = (t: TripParams) => {
  const v = buildVersions(t)[0]!;
  return { v, it: buildItinerary(t, v, { today: "2026-12-19" }) };
};

beforeAll(async () => {
  await loadOrigins();
  for (const id of ["florianopolis", "bombinhas", "balneario-camboriu"] as const) await loadDestination(id);
  // The planner's search index (public/dados/origens-<hash>.json).
  const file = readdirSync("public/dados").find((f) => /^origens-[0-9a-f]+\.json$/.test(f))!;
  registerOriginIndex(JSON.parse(readFileSync(`public/dados/${file}`, "utf8")));
});

describe("trips from abroad (E3)", () => {
  it("drives from Buenos Aires by the road and the border, with customs as an estimate", () => {
    const { v, it: itinerary } = build(trip({ de: "ext-buenos-aires", destino: "florianopolis", chegada: "own_car" }));
    const route = borderRoute("ext-buenos-aires", "florianopolis")!;
    expect(v.arrival.km).toBe(route.km);
    expect(route.km).toBeGreaterThan(1600);
    const legs = itinerary.arrivalLegs;
    expect(legs).toHaveLength(1);
    // January: the summer estimate (4 h); April: the low one (1 h).
    expect(legs[0]!.label).toMatch(/^Auto Buenos Aires → .*, por la frontera en Paso de los Libres–Uruguaiana \(espera en la aduana ~4 h, estimado\)$/);
    expect(legs[0]!.minutes).toBe(Math.round(((route.km / 75) * 60) / 5) * 5 + 240);
    const april = build(trip({ de: "ext-buenos-aires", destino: "florianopolis", chegada: "own_car", mes: 4 })).it.arrivalLegs[0]!;
    expect(april.label).toMatch(/\(espera en la aduana ~1 h, estimado\)$/);
    expect(itinerary.departure!.legs.at(-1)!.label).toMatch(/→ Buenos Aires, por la frontera en /);
  });

  it("takes the international bus from Montevideo, named in Spanish", () => {
    const { v, it: itinerary } = build(trip({ de: "ext-montevideu", destino: "bombinhas", chegada: "bus" }));
    expect(v.arrival.label).toMatch(/^Micro internacional hasta /);
    expect(itinerary.arrivalLegs.some((l) => /^Micro Montevideo → .*, por la frontera en Río Branco–Jaguarão/.test(l.label))).toBe(true);
    expect(itinerary.arrivalLegs.some((l) => /Montevidéu/.test(l.label))).toBe(false);
  });

  it("flies from Asunción and never adds customs to a flight", () => {
    const { v, it: itinerary } = build(trip({ de: "ext-assuncao", destino: "florianopolis", chegada: "flight" }));
    expect(v.arrival.mode).toBe("flight");
    expect(itinerary.arrivalLegs.some((l) => /aduana/.test(l.label))).toBe(false);
  });

  it("Ciudad del Este flies from Foz do Iguaçu, across the bridge", () => {
    expect(originById("ext-ciudad-del-este")!.airports[0]!.airport.iata).toBe("IGU");
  });

  it("Brazilian origins keep the straight-line road and no border", () => {
    const { it: itinerary } = build(trip({ de: "4106902", destino: "florianopolis", chegada: "own_car", lang: "pt" }));
    expect(itinerary.arrivalLegs.map((l) => l.kind)).toEqual(["car"]);
  });

  it("every foreign origin has a route to every destination, and AR/UY/PY a sourced notice", () => {
    for (const id of ["ext-buenos-aires", "ext-mendoza", "ext-ciudad-del-este", "ext-santiago"]) expect(borderRoute(id, "garopaba"), id).not.toBeNull();
    for (const c of ["AR", "UY", "PY"]) {
      expect(borderNotices(c).length, c).toBeGreaterThan(0);
      expect(borderNotices(c, "bus").length, c).toBe(borderNotices(c).length - 1); // without the car papers
      expect(borderNotices(c, "flight")).toEqual([]);
      expect(borderNotices(c, "own_car", false).length, c).toBe(borderNotices(c).length - 1);
      for (const { text, url, date } of borderNotices(c)) {
        expect(url).toMatch(/^https:\/\//);
        expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(text.length).toBeGreaterThan(10);
      }
    }
    expect(borderNotices("CL")).toEqual([]);
    expect(originCountry(originById("ext-montevideu")!)).toBe("UY");
  });

  it("finds Montevideo and Asunción by their Spanish names, and says them in Spanish", () => {
    expect(searchOrigins("montevideo", 3, "es")[0]).toMatchObject({ id: "ext-montevideu", name: "Montevideo", region: "Uruguay" });
    expect(searchOrigins("asuncion", 3, "es")[0]).toMatchObject({ id: "ext-assuncao", name: "Asunción", region: "Paraguay" });
    expect(searchOrigins("montevidéu", 3, "pt")[0]).toMatchObject({ id: "ext-montevideu", name: "Montevidéu" });
    expect(searchOrigins("mar del plata", 3, "es")[0]?.id).toBe("ext-mar-del-plata");
  });
});

describe("holidays of the origin country (E3)", () => {
  const on = (list: { date: string; name: string }[], date: string) => list.filter((h) => h.date === date).map((h) => h.name);

  it("Argentina: Ley 27.399 moves 17/6, 17/8 and 12/10 to a Monday; Carnaval is Monday and Tuesday", async () => {
    const { holidaysOf } = await import("./dates");
    const ar = holidaysOf(2027, "AR");
    expect(on(ar, "2027-02-08")).toEqual(["Carnaval"]);
    expect(on(ar, "2027-02-09")).toEqual(["Carnaval"]);
    expect(on(ar, "2027-06-21")).toEqual(["Güemes"]); // Thursday 17/6 → next Monday
    expect(on(ar, "2027-08-16")).toEqual(["San Martín"]); // Tuesday 17/8 → Monday before
    expect(on(ar, "2027-10-11")).toEqual(["Diversidad Cultural"]);
    expect(on(ar, "2027-07-09")).toEqual(["Independencia"]);
    expect(on(ar, "2027-04-21")).toEqual([]); // Tiradentes is Brazil's
  });

  it("Uruguay: the Semana de Turismo makes a 9-day long weekend", async () => {
    const { holidaysOf, longWeekends } = await import("./dates");
    const uy = holidaysOf(2027, "UY");
    for (const d of ["2027-03-22", "2027-03-23", "2027-03-24", "2027-03-25"]) expect(on(uy, d)).toEqual(["Semana de Turismo"]);
    expect(on(uy, "2027-05-17")).toEqual(["Batalla de Las Piedras"]); // Tuesday 18/5 → Monday before
    const turismo = longWeekends("2027-01-10", 10, "es", "UY").find((w) => w.name === "Semana de Turismo")!;
    expect(turismo).toMatchObject({ start: "2027-03-20", days: 9, bridge: 0 });
  });

  it("Paraguay: only the fixed holidays (the movable ones depend on a yearly decree); Jueves and Viernes Santo need no bridge", async () => {
    const { holidaysOf, longWeekends } = await import("./dates");
    const py = holidaysOf(2027, "PY");
    expect(on(py, "2027-03-25")).toEqual(["Jueves Santo"]);
    expect(on(py, "2027-03-01")).toEqual([]);
    const easter = longWeekends("2027-01-10", 10, "es", "PY").find((w) => w.start === "2027-03-25")!;
    expect(easter).toMatchObject({ days: 4, bridge: 0 });
  });

  it("Brazil keeps its own list", async () => {
    const { holidaysOf, nationalHolidays } = await import("./dates");
    expect(holidaysOf(2027)).toEqual(nationalHolidays(2027));
  });

  it("the date choice of a trip from Buenos Aires names the Argentine holiday as a day off", async () => {
    const { pickDates } = await import("./dates");
    const reasons = (country: "AR" | "BR") => pickDates(6, 3, [], "2027-05-01", "es", false, country).reasons.join(" | ");
    expect(reasons("AR")).toMatch(/feriado en Argentina: un día menos de trabajo/);
    expect(reasons("BR")).not.toMatch(/Argentina/);
  });
});
