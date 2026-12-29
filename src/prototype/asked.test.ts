import { describe, expect, it } from "vitest";
import { asked } from "./asked";
import { tripBrief } from "./brief";
import { buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";
import { textOf } from "./text";

const make = (over: Partial<TripParams>) => {
  const t: TripParams = { ...DEFAULTS, dias: 5, mes: 3, ...over };
  return { t, it: buildItinerary(t, buildVersions(t)[0]!, { today: "2026-12-01" }) };
};
const W = textOf("pt").brief.whyNot;

describe("what the traveler asked for (28/12/2026)", () => {
  it("says nothing when nothing was asked", () => {
    const { t, it: trip } = make({ destino: "florianopolis" });
    expect(asked(t, trip)).toEqual([]);
  });

  it("points each ask to a stop that is really on that day", () => {
    const { t, it: trip } = make({ destino: "blumenau", cidades: ["blumenau", "pomerode"], inclui: ["brewery"], chegada: "own_car", noite: ["sunset_drinks"] });
    const items = asked(t, trip);
    expect(items.map((a) => a.label)).toEqual(expect.arrayContaining(["Blumenau", "Pomerode", "Cervejaria"]));
    for (const a of items) {
      for (const d of a.days) expect(trip.days[d.n - 1]!.stops.some((s) => s.slot === d.slot)).toBe(true);
      expect(Boolean(a.reason)).toBe(a.days.length === 0);
    }
    expect(items.find((a) => a.label === "Pomerode")!.days.length).toBeGreaterThan(0);
  });

  it("a tasting with children says why it is out", () => {
    const { t, it: trip } = make({ destino: "urubici", criancas: [6], inclui: ["winery"] });
    expect(asked(t, trip)).toEqual([{ key: "winery", label: "Vinícola", days: [], reason: W.kids }]);
  });

  it("after an edit by hand the reason is neutral", () => {
    const { t, it: trip } = make({ destino: "urubici", criancas: [6], inclui: ["winery"] });
    expect(asked(t, trip, { edited: true })[0]!.reason).toBe(W.edited);
  });

  it("a town on a trip too short for it", () => {
    const { t, it: trip } = make({ destino: "blumenau", dias: 2, cidades: ["pomerode"], chegada: "own_car" });
    const town = asked(t, trip)[0]!;
    if (!town.days.length) expect(town.reason).toBe(W.townShort);
    expect(town.label).toBe("Pomerode");
  });

  it("every must-see is answered, and the PDF says the same", () => {
    const { t, it: trip } = make({ destino: "florianopolis", dias: 2, quero: ["praia-dos-ingleses", "praia-do-campeche", "bairro-santinho", "praia-da-joaquina"] });
    const items = asked(t, trip).filter((a) => a.key.startsWith("quero:"));
    expect(items.filter((a) => !a.days.length).length).toBeGreaterThanOrEqual(trip.unplaced.length);
    for (const u of trip.unplaced) expect(items.find((a) => a.key === `quero:${u.id}`)?.reason).toBeTruthy();
    const pdf = tripBrief(t, trip).asks.map((a) => a.text);
    for (const a of items) expect(pdf.some((line) => line.startsWith(`${a.label}: `))).toBe(true);
  });
});
