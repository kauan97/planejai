import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { isFastFoodChain } from "./quality";
import { ui as pt } from "../i18n/ui/pt";

const meals = (trip: TripParams) =>
  buildVersions(trip).flatMap((v) =>
    buildItinerary(trip, v, { today: "2026-11-09" }).days.flatMap((d) => d.stops.filter((s) => s.slot === "lunch" || s.slot === "dinner").map((s) => s.place)),
  );

describe("meals the engine picks (11/12/2026)", () => {
  it("never picks a fast-food chain (Burger King came up as a Luxo dinner in Blumenau)", () => {
    expect(isFastFoodChain("Burger King")).toBe(true);
    expect(isFastFoodChain("McDonald's")).toBe(true);
    expect(isFastFoodChain("Restaurante Típico Siedlertal")).toBe(false);
    for (const categoria of ["conforto", "luxo"] as const) {
      const trip = { ...DEFAULTS, destino: "blumenau", dias: 4, mes: 3, categoria } as TripParams;
      expect(meals(trip).filter((p) => isFastFoodChain(p.name)).map((p) => p.name)).toEqual([]);
    }
  });

  it("Blumenau leans on German food: at least a third of the meals", () => {
    const all = meals({ ...DEFAULTS, destino: "blumenau", dias: 4, mes: 3 } as TripParams);
    const german = all.filter((p) => /german/.test(p.tags.cuisine ?? ""));
    expect(german.length / all.length).toBeGreaterThanOrEqual(1 / 3);
  });
});

describe("Montando: the flight line is honest", () => {
  const B = pt.building;
  it("names the airport when it is far from the town and flags an unconfirmed route", () => {
    expect(B.fromMode("Curitiba", "flight", "Urubici", 380, { airport: "aeroporto de Florianópolis (FLN)", note: "confirm" })).toMatch(/de avião até o aeroporto de Florianópolis \(FLN\) \(rota a confirmar\)$/);
    expect(B.fromMode("São Paulo", "flight", "Florianópolis", 700, { airport: null, note: "connection" })).toMatch(/de avião, com conexão$/);
    expect(B.fromMode("São Paulo", "flight", "Florianópolis", 700, { airport: null, note: null })).toMatch(/de avião$/);
  });
});
