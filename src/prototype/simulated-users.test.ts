import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARCHETYPES } from "./archetypes";
import { arrivalFor, budgetPlan, buildItinerary, buildVersions, includeOptions, itineraryCosts, type Itinerary } from "./engine";
import { placeNotes } from "./notices";
import { isMeatHouse } from "./restrictions";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { TEXT } from "./text";

/** What 32 simulated travelers complained about (27/12/2026), kept as rules of the engine. */
const X = TEXT.pt;
const trips = (trip: Partial<TripParams>): { t: TripParams; it: Itinerary; id: string }[] => {
  const t = { ...DEFAULTS, dias: 5, mes: 1, ...trip } as TripParams;
  return buildVersions(t).map((v) => ({ t, id: v.id, it: buildItinerary(t, v, { today: "2026-12-27" }) }));
};
const names = (it: Itinerary) => it.days.flatMap((d) => d.stops.map((s) => s.place.id));
const text = (it: Itinerary) => JSON.stringify([it.warnings, it.days]);

describe("simulated travelers", () => {
  it("a version visits at least one of the places its name promises", () => {
    for (const [destino, list] of Object.entries(ARCHETYPES)) {
      for (const { it: plan, id } of trips({ destino } as Partial<TripParams>)) {
        const promised = list.find((a) => id === a.id || id.startsWith(`${a.id}-`))?.signature;
        if (promised) expect(names(plan).some((p) => promised.includes(p)), `${destino} ${id}`).toBe(true);
      }
    }
  });

  it("the Corvo Branco stop explains the booking of the Morro da Igreja, in both languages", () => {
    const opts = { month: 1, pet: false, start: "2027-01-10" };
    expect(placeNotes("serra-corvo-branco", opts, "pt").join()).toContain("Morro da Igreja");
    expect(placeNotes("morro-da-igreja", opts, "es").join()).toContain("reserva por vehículo");
  });

  it("living in the city: no lodging in the costs", () => {
    for (const { t, it: plan } of trips({ destino: "florianopolis", de: "4216602" } as Partial<TripParams>)) {
      expect(plan.version.arrival.mode).toBe("local");
      expect(itineraryCosts(t, plan).lines.find((l) => l.key === "lodging")?.value).toBe(0);
    }
  });

  it("with a pet every stop off the beach says to ask first", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", pet: true } as Partial<TripParams>))
      expect(text(plan)).toContain(X.notes.checkPet);
  });

  it("no sunset stop at a viewpoint that faces the sea to the east", () => {
    const east = ["mirante-do-morro-das-pedras", "mirante-da-barra-da-lagoa-norte", "mirante-da-barra-da-lagoa-sul"];
    for (const { it: plan } of trips({ destino: "florianopolis", dias: 7 } as Partial<TripParams>))
      expect(plan.days.flatMap((d) => d.stops).filter((s) => s.slot === "sunset" && east.includes(s.place.id))).toEqual([]);
  });

  it("no text shown to people explains where our data came from", () => {
    for (const f of readdirSync("public/dados").filter((n) => n.endsWith(".json") && !n.includes("busca"))) {
      expect(readFileSync(`public/dados/${f}`, "utf8").match(/"(?:why|description)[^"]*":\s*"[^"]*(?:\bOSM\b|cujo nome|a confirmar)[^"]*"/g) ?? [], f).toEqual([]);
    }
  });

  it("coming for the beach in winter: beach on more than one day; small children keep a single one", () => {
    const beachDays = (it: Itinerary) => it.days.filter((d) => d.stops.some((s) => s.role === "beach")).length;
    const winter = { destino: "garopaba", mes: 6, lugares: ["beach_lively"] } as Partial<TripParams>;
    for (const { it: plan } of trips(winter)) expect(beachDays(plan)).toBeGreaterThanOrEqual(2);
    for (const { it: plan } of trips({ ...winter, criancas: [5] })) expect(beachDays(plan)).toBeLessThanOrEqual(1);
  });

  it("sunset with a drink names a bar near the viewpoint; never for who avoids alcohol", () => {
    const asked = { destino: "florianopolis", noite: ["sunset_drinks"] } as Partial<TripParams>;
    expect(trips(asked).some(({ it: plan }) => text(plan).includes("Para o drink:"))).toBe(true);
    for (const { it: plan } of trips({ ...asked, evitar: ["alcohol"] })) expect(text(plan)).not.toContain("Para o drink:");
  });

  it("the size of the group in cars: seven seats only up to seven people", () => {
    expect(X.tips.bigGroup(7, "rental_car")).toContain("7 lugares");
    expect(X.tips.bigGroup(8, "rental_car")).not.toContain("7 lugares");
    expect(X.tips.bigGroup(9, "ride_hailing")).toContain("Peça 3");
  });

  it("dogs are not allowed on the sand of Florianópolis", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", pet: true } as Partial<TripParams>))
      if (plan.days.some((d) => d.stops.some((s) => s.place.kind === "beach"))) expect(text(plan)).toContain(X.notes.noDogsOnSand);
  });

  it("without dates the trip leaves time to book", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", mes: 1 })) expect(plan.days[0]!.date >= "2027-01-08").toBe(true);
  });

  it("a teenager does not get the notice for children at sea", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", criancas: [15] })) expect(text(plan)).not.toContain(X.tips.kidsSea);
  });

  it("who sleeps at home reads no lodging in the reasons and tips", () => {
    const local = trips({ destino: "florianopolis", de: "4205407" } as Partial<TripParams>).filter(({ it: plan }) => plan.version.arrival.mode === "local");
    expect(local.length).toBeGreaterThan(0);
    for (const { it: plan } of local) expect(JSON.stringify(plan.days.map((d) => [d.tips, d.stops.map((s) => s.why)]))).not.toMatch(/\bda (sua )?hospedagem\b/);
  });

  it("the cheapest total that counts on the family's car comes with the choice of driving", () => {
    const t = { ...DEFAULTS, destino: "bombinhas", de: "3543402", criancas: [3, 8, 14], dias: 7, mes: 1, orcamento: 6000 } as TripParams;
    const versions = buildVersions(t);
    const plan = budgetPlan(t, versions)!;
    expect(versions.some((v) => v.arrival.mode === "own_car")).toBe(false);
    expect(plan.floor.mode).toBe("own_car");
    expect(plan.exits.map((e) => e.id)).toContain("carro");
  });

  it("a vegan is not sent to a steak or seafood house when there is another kitchen", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", restricoes: ["vegan"] })) {
      const meals = plan.days.flatMap((d) => d.stops.filter((s) => s.role === "meal"));
      expect(meals.filter((s) => isMeatHouse(s.place)).map((s) => s.place.id)).toEqual([]);
    }
  });

  it("a week with kids next to Beto Carrero hears about it", () => {
    for (const { it: plan } of trips({ destino: "bombinhas", dias: 7, criancas: [6, 8], locomocao: "rental_car" } as Partial<TripParams>)) expect(text(plan)).toContain("Beto Carrero World, em Penha");
  });

  it("the club never falls on a Sunday when the stay has a Friday or a Saturday", () => {
    let clubs = 0;
    for (const { it: plan } of trips({ destino: "florianopolis", dias: 4, mes: 3, ritmo: "intense", noite: ["party"], lugares: ["beach_lively"], adultos: 6 } as Partial<TripParams>))
      for (const day of plan.days) for (const stop of day.stops) if (stop.place.tags["roteirosc:experience"] === "nightclub") {
        clubs++;
        expect([5, 6]).toContain(new Date(`${day.date}T12:00:00Z`).getUTCDay());
      }
    expect(clubs).toBeGreaterThan(0);
  });

  it("the drive up the mountains takes mountain time, and the badge, the leg and the way home agree", () => {
    const hours = (destino: string, de: string) => arrivalFor({ ...DEFAULTS, destino, de, chegada: "own_car" } as TripParams, false).hours;
    // OSRM, 27/12/2026: 3.2 h, 4 h, 8 h, 4.2 h, 1.2 h.
    expect(hours("urubici", "4205407")).toBeGreaterThan(2.9);
    expect(hours("florianopolis", "4209300")).toBeGreaterThan(3.6);
    expect(hours("blumenau", "4204202")).toBeGreaterThan(7);
    expect(hours("florianopolis", "4106902")).toBeCloseTo(4.2, 0);
    expect(hours("balneario-camboriu", "4205407")).toBeLessThan(1.4);
  });

  it("the same indoor place is not the rain plan again while there is a café around", () => {
    for (const { it: plan } of trips({ destino: "urubici", de: "4205407", dias: 7 })) {
      const rain = plan.days.flatMap((d) => (d.rainPlan ? [d.rainPlan.id] : []));
      expect(new Set(rain).size).toBeGreaterThanOrEqual(Math.min(3, rain.length));
    }
  });

  it("who avoids crowds does not eat at the most crowded restaurant of the island", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", evitar: ["crowds"], lugares: ["beach_quiet"], criancas: [6] })) expect(names(plan)).not.toContain("bar-do-arante");
  });

  it("the distance written on the card is the one on the leg above it", () => {
    let seen = 0;
    for (const { it: plan } of trips({ destino: "florianopolis", ritmo: "intense" }))
      for (const stop of plan.days.flatMap((d) => d.stops)) {
        const written = stop.why.join(" ").match(/a ([\d.,]+) km do (?:programa anterior|passeio da manhã)/i)?.[1];
        if (!written || !stop.travel) continue;
        seen++;
        expect(Number(written.replace(",", "."))).toBeCloseTo(stop.travel.km, 0);
      }
    expect(seen).toBeGreaterThan(0);
  });

  it("reduced mobility: no day of five stops unless they asked for an intense pace", () => {
    const most = (trip: Partial<TripParams>) => Math.max(...trips({ destino: "balneario-camboriu", lugares: ["culture"], ...trip }).flatMap(({ it: plan }) => plan.days.map((d) => d.stops.length)));
    expect(most({ mobilidade: true })).toBeLessThanOrEqual(4);
    expect(most({ mobilidade: true, ritmo: "intense" })).toBeGreaterThan(4);
  });

  it("no boat trip is offered with a baby", () => {
    expect(includeOptions({ ...DEFAULTS, destino: "balneario-camboriu", criancas: [6] } as TripParams)).toContain("boat");
    expect(includeOptions({ ...DEFAULTS, destino: "balneario-camboriu", criancas: [1] } as TripParams)).not.toContain("boat");
  });

  it("the morning after a nightclub starts at 10h30 or later", () => {
    let seen = 0;
    for (const { it: plan } of trips({ destino: "balneario-camboriu", noite: ["party"], inicio: "2027-01-07", dias: 5 } as Partial<TripParams>))
      plan.days.forEach((d, i) => {
        if (!d.stops.some((s) => s.place.tags["roteirosc:experience"] === "nightclub")) return;
        const morning = plan.days[i + 1]?.stops.find((s) => s.slot === "morning" && !s.fullDay);
        if (morning) { seen++; expect(morning.start >= "10:30", morning.start).toBe(true); }
      });
    expect(seen).toBeGreaterThan(0);
  });

  it("whoever asks for wineries gets two on a longer mountain trip, one on a short one", () => {
    const wineries = (dias: number) => trips({ destino: "urubici", inclui: ["winery"], dias, locomocao: "rental_car" } as Partial<TripParams>).map(({ it: plan }) => plan.days.flatMap((d) => d.stops).filter((s) => s.place.tags["roteirosc:experience"] === "winery_visit").length);
    expect(Math.max(...wineries(5))).toBeGreaterThanOrEqual(2);
    expect(Math.max(...wineries(3))).toBeLessThanOrEqual(1);
  });

  it("whoever asks for the sunset in Florianópolis gets a beach facing west", () => {
    const got = trips({ destino: "florianopolis", noite: ["sunset_drinks"], dias: 6, locomocao: "rental_car" } as Partial<TripParams>).filter(({ it: plan }) => plan.days.some((d) => d.stops.some((s) => s.slot === "sunset" && s.place.kind === "beach")));
    expect(got.length).toBeGreaterThan(0);
  });

  it("a beach with a cold sea is a short visit", () => {
    const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
    for (const { it: plan } of trips({ destino: "florianopolis", mes: 7, lugares: ["beach_quiet"] } as Partial<TripParams>))
      for (const s of plan.days.flatMap((d) => d.stops)) if (s.role === "beach") expect(minutes(s.end) - minutes(s.start)).toBeLessThanOrEqual(120);
  });

  it("no trail on the way home", () => {
    for (const { it: plan } of trips({ destino: "florianopolis", lugares: ["nature"], dias: 6 } as Partial<TripParams>)) expect(plan.days.at(-1)!.stops.some((s) => s.role === "trail")).toBe(false);
  });

  it("says the time zone, the solo dinner and Valentine's Day only to whom they matter", () => {
    const manaus = trips({ destino: "florianopolis", de: "1302603" } as Partial<TripParams>)[0]!.it;
    expect(text(manaus)).toContain("1 hora à frente");
    expect(text(trips({ destino: "florianopolis" } as Partial<TripParams>)[0]!.it)).not.toContain("à frente da sua cidade");
    expect(trips({ destino: "florianopolis", adultos: 1 } as Partial<TripParams>).some(({ it: plan }) => text(plan).includes("Viajando só"))).toBe(true);
    const june = trips({ destino: "florianopolis", adultos: 2, inicio: "2027-06-10", mes: 6 } as Partial<TripParams>)[0]!.it;
    expect(june.days.find((d) => d.date === "2027-06-12")?.tips).toContain(X.tips.valentinesDinner);
  });
});
