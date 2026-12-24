import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../data/destinations";
import { BUSINESS_INFO_FILE, BusinessInfoFile, CLOSED_OVERRIDES_FILE, PICKS_FILE, PicksFile, pickKind } from "../data/schemas";
import { RuntimeExtras, buildExtras, buildRuntime, ownSite } from "./runtime";
import { loadDestination, loadOrigins } from "./data";
import { addPins, buildItinerary, buildVersions } from "./engine";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const all = Object.values(DESTINATIONS).filter((d) => existsSync(join(d.dataDir, PICKS_FILE)));

describe("houses picked by hand (picks.json)", () => {
  it.each(all.map((d) => [d.id, d] as const))("%s: every pick reaches the engine once, checked, and leaves the search file", (_id, dest) => {
    const picks = PicksFile.parse(JSON.parse(readFileSync(join(dest.dataDir, PICKS_FILE), "utf8")));
    const { places } = buildRuntime(dest);
    const extras: RuntimeExtras = buildExtras(dest);
    const searchable = new Set(extras.places.map((p) => p[0]));
    for (const pick of picks) {
      const found = Object.entries(places).flatMap(([kind, list]) => list.filter((p) => p.id === pick.id).map((p) => ({ kind, p })));
      expect(found.map((f) => f.kind), pick.id).toEqual([pickKind(pick.type)]);
      // An owner pick may be only "weak" (its own pages show it exists), which the runtime does not carry.
      if (pick.owner) expect(found[0]!.p.tags["roteirosc:rep"], pick.id).not.toBe("avoid");
      else expect(found[0]!.p.tags["roteirosc:rep"], pick.id).toBe("ok");
      if (pick.owner) {
        expect(found[0]!.p.source, pick.id).toBe("owner");
        expect(found[0]!.p.geo, pick.id).toEqual(pick.owner.geo);
        expect(found[0]!.p.tags["roteirosc:owner"], pick.id).toBeTruthy();
      }
      expect(found[0]!.p.region, pick.id).not.toBeNull();
      expect(searchable.has(pick.id), pick.id).toBe(false);
    }
  });

  it("a house that sleeps fewer than the party is never its lodging example", async () => {
    const dest = all.find((d) => d.id === "bombinhas")!;
    const picks = PicksFile.parse(JSON.parse(readFileSync(join(dest.dataDir, PICKS_FILE), "utf8")));
    const small = picks.find((p) => p.owner?.capacity === 2);
    expect(small).toBeDefined();
    await loadDestination("bombinhas");
    await loadOrigins();
    const shown = (adultos: number, criancas: number[]) =>
      (["economico", "conforto"] as const).flatMap((categoria) => {
        const t: TripParams = { ...DEFAULTS, destino: "bombinhas", dias: 4, mes: 1, categoria, adultos, criancas };
        // Based in Zimbros (the quiet version): the house is in Sertãozinho, the same region.
        return buildVersions(t).flatMap((v) => buildItinerary(t, { ...v, baseId: "zimbros", region: "zimbros" }, { today: "2026-12-23" }).lodging.map((p) => p.id));
      });
    expect(shown(2, [])).toContain(small!.id);
    // Registered houses come first (tech lead, 23/12/2026).
    const t: TripParams = { ...DEFAULTS, destino: "bombinhas", dias: 4, mes: 1, categoria: "economico", adultos: 2, criancas: [] };
    expect(buildItinerary(t, { ...buildVersions(t)[0]!, baseId: "zimbros", region: "zimbros" }, { today: "2026-12-23" }).lodging[0]?.id).toBe(small!.id);
    expect(shown(2, [6])).not.toContain(small!.id);
    expect(shown(4, [])).not.toContain(small!.id);
  });

  it("every place approved in 'Cadastre seu negócio' is in the app, and a lodging can be picked as 'my hotel'", () => {
    for (const dest of Object.values(DESTINATIONS)) {
      const path = join(dest.dataDir, BUSINESS_INFO_FILE);
      if (!existsSync(path)) continue;
      const { places } = buildRuntime(dest);
      const all = new Map(Object.values(places).flat().map((p) => [p.id, p]));
      for (const { id } of BusinessInfoFile.parse(JSON.parse(readFileSync(path, "utf8")))) {
        expect(all.has(id), `${dest.id}: ${id}`).toBe(true);
        // HotelSearch lists places.lodging: a lodging there can be picked (hosp) and the trip starts from it.
        if (all.get(id)!.kind === "lodging") expect(places.lodging!.some((p) => p.id === id && p.tags["roteirosc:owner"]), id).toBe(true);
      }
    }
  });

  it("a house checked as closed is not in the app", () => {
    for (const dest of Object.values(DESTINATIONS)) {
      const path = join(dest.dataDir, CLOSED_OVERRIDES_FILE);
      if (!existsSync(path)) continue;
      const closed = (JSON.parse(readFileSync(path, "utf8")) as { id: string; tipo: string }[]).filter((c) => c.tipo !== "reforma").map((c) => c.id);
      const shown = new Set(Object.values(buildRuntime(dest).places).flatMap((list) => list.map((p) => p.id)));
      expect(closed.filter((id) => shown.has(id))).toEqual([]);
    }
  });

  it("the Site link is the house's own page", () => {
    expect(ownSite("https://www.tripadvisor.com.br/Restaurant_Review-x")).toBeNull();
    expect(ownSite("https://www.ifood.com.br/delivery/x")).toBeNull();
    expect(ownSite("https://linktr.ee/mils?fbclid=abc")).toBe("https://linktr.ee/mils");
    expect(ownSite("https://casa.com.br/cardapio")).toBe("https://casa.com.br/cardapio");
  });

  it("Costa da Lagoa has no road: never our pick for a meal, a bar or a bed; by hand, the crossing is said", async () => {
    await loadDestination("florianopolis");
    await loadOrigins();
    const there = (g: { lat: number; lng: number }) => g.lat > -27.553 && g.lat < -27.537 && g.lng > -48.468 && g.lng < -48.455;
    for (const comida of [[], ["local"], ["fine_dining"]] as TripParams["comida"][])
      for (const ocasiao of ["none", "honeymoon"] as TripParams["ocasiao"][])
        for (const mes of [1, 10]) {
          const t: TripParams = { ...DEFAULTS, destino: "florianopolis", dias: 7, mes, categoria: "conforto", comida, ocasiao };
          for (const version of buildVersions(t)) {
            const it = buildItinerary(t, version, { today: "2026-12-14" });
            expect(it.days.flatMap((d) => d.stops.filter((s) => (s.place.kind === "restaurant" || s.place.kind === "bar") && there(s.place.geo)).map((s) => s.place.id))).toEqual([]);
            expect(it.lodging.filter((p) => there(p.geo)).map((p) => p.id)).toEqual([]);
          }
        }
    const t: TripParams = { ...DEFAULTS, destino: "florianopolis", dias: 4, mes: 5, categoria: "conforto" };
    const version = buildVersions(t)[0]!;
    const plan = buildItinerary(t, version, { today: "2026-12-14" });
    const byHand = buildItinerary(t, version, { today: "2026-12-14", pins: addPins(plan, { day: 1, slot: "lunch" }, "lagoa-azul") });
    const pinned = byHand.days.flatMap((d) => d.stops).filter((s) => s.place.id === "lagoa-azul");
    expect(pinned).toHaveLength(1);
    for (const s of pinned) expect(s.notes.join(" ")).toContain("Só de barco ou por trilha");
  });
});
