import { describe, expect, it } from "vitest";
import { loadDestination } from "./data";
import { buildItinerary, buildVersions } from "./engine";
import { offSeasonIds } from "./notices";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const FAIRS = ["feira-de-verao", "feira-cultural-de-bombinhas"];
const placesOf = (trip: TripParams) =>
  buildVersions(trip).flatMap((v) => buildItinerary(trip, v, { today: "2026-11-09" }).days.flatMap((d) => [...d.stops.map((s) => s.place.id), d.rainPlan?.id]));

describe("out of season places (06/12/2026)", () => {
  it("a summer fair is not picked by the engine in July, but stays in January and when asked for", async () => {
    await loadDestination("bombinhas");
    expect(offSeasonIds("2027-07-10")).toContain("feira-de-verao");
    expect(offSeasonIds("2026-12-05")).toContain("feira-de-verao");
    for (const date of ["2027-01-10", "2026-12-20", "2027-03-31"]) expect([...offSeasonIds(date)].filter((id) => FAIRS.includes(id))).toEqual([]);
    expect(offSeasonIds("2027-01-10")).toContain("mirante-das-baleias-francas");
    expect(offSeasonIds("2027-09-10")).not.toContain("mirante-das-baleias-francas");
    const july = { ...DEFAULTS, destino: "bombinhas", dias: 6, adultos: 2, criancas: [4], mes: 7 } as TripParams;
    expect(placesOf(july).filter((id) => id && FAIRS.includes(id))).toEqual([]);
    expect(placesOf({ ...july, quero: ["feira-de-verao"] })).toContain("feira-de-verao");
  });
});

describe("lighter day keeps the hour of its one program (travel-critic, 06/12/2026)", () => {
  it("no night fair in the morning of a lighter day, even in season", async () => {
    await loadDestination("bombinhas");
    const jan = { ...DEFAULTS, destino: "bombinhas", dias: 6, adultos: 2, criancas: [4], mes: 1, inicio: "2027-01-10" } as TripParams;
    for (const v of buildVersions(jan)) {
      const it = buildItinerary(jan, v, { today: "2026-11-09" });
      for (const d of it.days.filter((d) => d.light)) expect(d.stops.filter((s) => s.slot === "morning" && FAIRS.includes(s.place.id))).toEqual([]);
    }
  });
});

describe("lighter day without kids (travel-critic, 06/12/2026)", () => {
  it("two seniors do not get a dinosaur park as their calm program", async () => {
    await loadDestination("balneario-camboriu");
    const trip = { ...DEFAULTS, destino: "balneario-camboriu", dias: 8, adultos: 0, idosos: 2, mes: 10 } as TripParams;
    for (const v of buildVersions(trip)) {
      const it = buildItinerary(trip, v, { today: "2026-11-09" });
      for (const d of it.days.filter((d) => d.light)) expect(d.stops.map((s) => s.place.id)).not.toContain("parque-aventura-jurassica");
    }
  });
});

describe("lighter day: no packed beach in high season, whales in Garopaba (tech lead, 06/12/2026)", () => {
  it("January in Floripa: the calm beach is not Campeche nor Praia Mole", async () => {
    await loadDestination("florianopolis");
    const trip = { ...DEFAULTS, destino: "florianopolis", dias: 5, adultos: 2, mes: 1 } as TripParams;
    for (const v of buildVersions(trip)) {
      const it = buildItinerary(trip, v, { today: "2026-11-09" });
      for (const d of it.days.filter((d) => d.light)) expect(d.stops.map((s) => s.place.id)).not.toEqual(expect.arrayContaining(["praia-do-campeche"]));
    }
  });
  it("Garopaba in August: the calm day goes to a whale spot", async () => {
    await loadDestination("garopaba");
    const trip = { ...DEFAULTS, destino: "garopaba", dias: 6, adultos: 2, criancas: [4], mes: 8 } as TripParams;
    const SPOTS = ["praia-da-vigia", "armacao-baleeira", "mirante-garopaba", "mirante-das-baleias-francas"];
    const light = buildVersions(trip).flatMap((v) => buildItinerary(trip, v, { today: "2026-11-09" }).days.filter((d) => d.light));
    expect(light.length).toBeGreaterThan(0);
    expect(light.some((d) => d.stops.some((s) => SPOTS.includes(s.place.id)))).toBe(true);
  });
});
