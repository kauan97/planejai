import { describe, expect, it } from "vitest";
import { buildItinerary, buildVersions, proposalDay } from "./engine";
import { pendingQuiz, parseAnswered } from "./quiz";
import { DEFAULTS } from "./query";
import type { TripParams } from "./params";

describe("marriage proposal", () => {
  it("picks the middle of the trip, never the way back", () => {
    expect([1, 2, 3, 4, 5, 7].map(proposalDay)).toEqual([0, 0, 1, 1, 2, 3]);
  });

  it.each(["florianopolis", "urubici", "bombinhas"] as const)("%s: a sunset viewpoint and dinner on that day, with the reason and the tip", (destino) => {
    const t: TripParams = { ...DEFAULTS, destino, dias: 5, ocasiao: "proposal", ritmo: "relaxed" };
    const it0 = buildItinerary(t, buildVersions(t)[0]!, { today: "2026-11-09" });
    const day = it0.days[proposalDay(5)]!;
    const spot = day.stops.find((s) => s.slot === "sunset");
    expect(spot).toBeDefined();
    expect(spot!.why[0]).toMatch(/Bom lugar para o pedido/);
    // Dinner when the data has one near the lodging (the mountain base may have none mapped).
    const dinner = day.stops.find((s) => s.slot === "dinner");
    if (dinner) expect(day.tips.join(" ")).toContain(dinner.place.name);
    expect(day.tips.join(" ")).toMatch(/Dia do pedido/);
    // Only that day: a relaxed pace has no sunset slot otherwise.
    expect(it0.days.filter((d, i) => i !== proposalDay(5)).every((d) => !d.stops.some((s) => s.why[0]?.includes("pedido")))).toBe(true);
  });
});

describe("quiz after Conte sua viagem", () => {
  it("asks only the questions the text did not answer", () => {
    expect(pendingQuiz("florianopolis", parseAnswered("ocasiao,ritmo,hack")).map((q) => q.key)).toEqual(["lugares", "noite", "comida", "locomocao", "evitar"]);
    expect(pendingQuiz("florianopolis", parseAnswered(undefined))).toHaveLength(7);
  });
});
