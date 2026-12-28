import { beforeAll, describe, expect, it } from "vitest";
import { haversineKm } from "./cities";
import { LISTED_IDS } from "../data/destinations";
import { loadDestination } from "./data";
import { buildItinerary, buildVersions } from "./engine";
import { parseTrip } from "./params";

/** Hours of road home on the last day (tech lead, 13/12/2026: sent from Santo Antônio to Jurerê before ~9 h to São Paulo). */
describe("the last day before a long drive", () => {
  beforeAll(async () => {
    await Promise.all(LISTED_IDS.map((id) => loadDestination(id)));
  });

  const lastDays = (raw: Record<string, string>) => {
    const t = parseTrip({ de: "3550308", chegada: "own_car", dias: "5", adultos: "2", ...raw });
    return buildVersions(t).map((v) => ({ v, itinerary: buildItinerary(t, v) }));
  };

  it("has no trail, stays by the lodging and leaves by early afternoon", () => {
    const far: string[] = [];
    for (const destino of LISTED_IDS)
      for (const mes of ["1", "4", "7"])
        for (const { v, itinerary } of lastDays({ destino, mes })) {
          const day = itinerary.days.at(-1)!;
          const program = day.stops.filter((s) => s.role !== "meal");
          const home = program[0]?.from;
          expect(program.some((s) => s.role === "trail"), `${destino} ${mes} ${v.id}`).toBe(false);
          if (home && haversineKm(home, program[0]!.place.geo) > 4) far.push(`${destino} ${mes} ${v.id}: ${program[0]!.place.name} ${haversineKm(home, program[0]!.place.geo).toFixed(1)} km`);
          expect(day.tips.some((x) => x.startsWith("Dia de estrada"))).toBe(day.stops.length > 0);
        }
    // A rural lodging (Urubici) has nothing to see within a few km: it keeps the nearest sight.
    expect(far.filter((x) => !x.startsWith("urubici"))).toEqual([]);
  });

  it("the trip that raised it: base in Ingleses first, and no version crosses to Jurerê on the way home", () => {
    const all = lastDays({ destino: "florianopolis", inicio: "2027-02-01", mes: "2", pet: "1", categoria: "conforto", lugares: "culture,gastronomy,nature", ritmo: "intense", noite: "live_music,sunset_drinks", quero: "bairro-santinho,praia-dos-ingleses", volta: "tarde" });
    expect(all[0]!.v.id).toBe("perto-ingleses");
    for (const { v, itinerary } of all) for (const s of itinerary.days.at(-1)!.stops) expect(s.travel?.km ?? 0, `${v.id}: ${s.place.name}`).toBeLessThan(7);
  });

  it("with a pet, never suggests Ilha do Campeche (no animals there)", () => {
    const placed = (raw: Record<string, string>) => lastDays({ destino: "florianopolis", mes: "2", lugares: "nature", ...raw }).flatMap(({ itinerary }) => itinerary.days.flatMap((d) => d.stops.flatMap((s) => [s.place.id, ...s.alternatives])));
    expect(placed({})).toContain("ilha-do-campeche");
    expect(placed({ pet: "1" })).not.toContain("ilha-do-campeche");
    expect(placed({ pet: "1", quero: "ilha-do-campeche" })).toContain("ilha-do-campeche");
  });

  it("says when they get home late, unless they chose the time", () => {
    const tips = (raw: Record<string, string>) => lastDays({ destino: "balneario-camboriu", mes: "4", ...raw })[0]!.itinerary.days.at(-1)!.tips.join(" ");
    expect(tips({})).toContain("tarde da noite"); // 8,5 h: still leaves after lunch
    // Florianópolis is past the 9 h of a driving day: leaves after breakfast, so nobody gets home late.
    expect(tips({ destino: "florianopolis" })).not.toContain("tarde da noite");
    expect(tips({ volta: "tarde" })).not.toContain("tarde da noite");
  });

  it("a short way home keeps the usual last day", () => {
    const t = parseTrip({ de: "4106902", chegada: "own_car", dias: "5", adultos: "2", destino: "florianopolis", mes: "4" });
    expect(buildItinerary(t, buildVersions(t)[0]!).days.at(-1)!.tips.some((x) => x.startsWith("Dia de estrada"))).toBe(false);
  });
});
