import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DESTINATIONS } from "../data/destinations";
import { BUSINESS_INFO_FILE, BusinessInfoFile, CLOSED_OVERRIDES_FILE, PICKS_FILE, PicksFile, pickKind } from "../data/schemas";
import { RuntimeExtras, buildExtras, buildRuntime, ownSite } from "./runtime";
import { loadDestination, loadOrigins } from "./data";
import { addPins, buildItinerary, buildVersions, REGISTERED_NEAR_KM } from "./engine";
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

  it("a house that sleeps fewer than the party is never suggested", async () => {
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
        return buildVersions(t).flatMap((v) => {
          const it = buildItinerary(t, { ...v, baseId: "zimbros", region: "zimbros" }, { today: "2026-12-23" });
          return [...it.registered.map((r) => r.place.id), ...it.lodging.map((p) => p.id)];
        });
      });
    expect(shown(2, [])).toContain(small!.id);
    expect(shown(2, [6])).not.toContain(small!.id);
    expect(shown(4, [])).not.toContain(small!.id);
  });

  it("a registered card always has a button, and a house let by its owner never shows a WhatsApp", () => {
    const owner = { submission: 9, street: "way/1", street_m: 50, geo: { lat: -27.1, lng: -48.5 }, sources: [{ type: "owner", ref: "https://example.com/casa", fetched_at: "2026-12-24" }] };
    const pick = (o: object) => PicksFile.safeParse([{ id: "casa-teste", name: "Casa Teste", type: "guest_house", owner: { ...owner, ...o } }]).success;
    expect(pick({ kind: "inn", whatsapp: "5548999999999" })).toBe(true);
    expect(pick({ kind: "rental", listing: "https://airbnb.com/h/casa" })).toBe(true);
    expect(pick({ kind: "rental", whatsapp: "5548999999999", listing: "https://airbnb.com/h/casa" })).toBe(false);
    expect(pick({ kind: "inn" })).toBe(false);
  });

  it("a registered lodging is a card on top of 'Onde ficar': its region or a short drive from the base, never past the trip's needs", async () => {
    await loadDestination("bombinhas");
    await loadOrigins();
    const trip = (extra: Partial<TripParams> = {}): TripParams => ({ ...DEFAULTS, destino: "bombinhas", de: "3550308", dias: 4, mes: 1, adultos: 2, criancas: [], ...extra });
    const cards = (t: TripParams) => buildVersions(t).map((v) => buildItinerary(t, v, { today: "2026-12-24" }).registered);
    // A couple with no wish: based in the Centro or in Bombas, the house in Sertãozinho is ~4 km away, and said so.
    for (const list of cards(trip())) {
      expect(list.map((r) => r.place.id)).toEqual(["refugio-chales"]);
      expect(list[0]!.km).toBeGreaterThan(0);
      expect(list[0]!.km).toBeLessThanOrEqual(REGISTERED_NEAR_KM);
    }
    // Same region as the base (Zimbros): no distance to say. Never also in the list below the card.
    const t = trip();
    const zimbros = buildItinerary(t, { ...buildVersions(t)[0]!, baseId: "zimbros", region: "zimbros" }, { today: "2026-12-24" });
    expect(zimbros.registered[0]?.km).toBeNull();
    expect(zimbros.lodging.map((p) => p.id)).not.toContain("refugio-chales");
    // A pet, a mobility need or an accessible room the owner did not tick, luxo, or an own booking: no card.
    for (const extra of [{ pet: true }, { mobilidade: true }, { hosp: "refugio-chales" }]) expect(cards(trip(extra)).flat(), JSON.stringify(extra)).toEqual([]);
    // Luxo: no pousada card (the cheaper take, one step down, may have it).
    const luxo = trip({ categoria: "luxo" });
    for (const v of buildVersions(luxo).filter((x) => x.category === "luxo")) expect(buildItinerary(luxo, v, { today: "2026-12-24" }).registered).toEqual([]);
    // Stable: the same trip, the same cards.
    expect(cards(trip())).toEqual(cards(trip()));
  });

  it("with an own hotel, a version's title and pitch say the style, never the archetype's base", async () => {
    await loadDestination("bombinhas");
    await loadOrigins();
    const t: TripParams = { ...DEFAULTS, destino: "bombinhas", de: "4106902", dias: 4, mes: 1, adultos: 2, criancas: [], hosp: "refugio-chales" };
    const versions = buildVersions(t);
    expect(versions.length).toBeGreaterThan(0);
    for (const v of versions) {
      expect(v.title.startsWith("Refúgio Chalés: ")).toBe(true);
      expect(`${v.title} ${v.pitch}`).not.toMatch(/Centro|Bombas|Zimbros|tudo a pé/);
      expect(v.pitch).toMatch(/^Todos os dias saem da sua hospedagem/);
    }
    expect(buildVersions({ ...t, hosp: undefined })[0]!.title).not.toContain("Refúgio");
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
