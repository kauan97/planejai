import { describe, expect, it } from "vitest";
import { planAnchors, preferredSlots, slotKey, type AnchorDay, type AnchorEnv } from "./anchors";
import { buildItinerary, buildVersions, catalogOf, encodePins, parsePins, pinsOf, placePrice, swapPins, type Itinerary } from "./engine";
import { haversineKm } from "./cities";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

// ---------------------------------------------------------------- pure placement

const day = (region: string, extra: Partial<AnchorDay> = {}): AnchorDay => ({ slots: ["morning", "lunch", "afternoon", "sunset", "dinner"], region, rainChance: null, edge: false, ...extra });
const env = (over: Partial<AnchorEnv> = {}): AnchorEnv => ({
  neighbors: (r) => ({ norte: ["leste", "centro"], sul: ["lagoa", "centro"], lagoa: ["leste", "centro", "sul"], centro: ["lagoa", "norte", "sul", "continente"], leste: ["lagoa", "norte"], continente: ["centro"] })[r] ?? [],
  isOpen: () => true,
  fixed: () => false,
  ...over,
});

describe("planAnchors (where each request goes)", () => {
  it("keeps same-region requests on the same day and spreads the others", () => {
    const plan = planAnchors(
      [
        { id: "a", kind: "beach", region: "sul", slots: ["morning", "afternoon"] },
        { id: "b", kind: "restaurant", region: "sul", slots: ["lunch", "dinner"] },
        { id: "c", kind: "beach", region: "norte", slots: ["morning", "afternoon"] },
      ],
      [day("centro"), day("sul"), day("norte")],
      env(),
    );
    expect(plan.at.get(slotKey(1, "morning"))).toBe("a");
    expect(plan.at.get(slotKey(1, "lunch"))).toBe("b");
    expect(plan.at.get(slotKey(2, "morning"))).toBe("c");
    expect(plan.unplaced).toEqual([]);
  });

  it("uses the slot each kind is best at", () => {
    expect(preferredSlots("attraction", true, false)[0]).toBe("sunset");
    expect(preferredSlots("restaurant", false, false)).toEqual(["lunch", "dinner"]);
    expect(preferredSlots("attraction", false, true)[0]).toBe("afternoon");
    expect(preferredSlots("bar", false, false)).toEqual(["night"]);
  });

  it("avoids a day when the place is closed and never takes a slot fixed by hand", () => {
    const plan = planAnchors(
      [{ id: "museu", kind: "attraction", region: "centro", slots: ["morning", "afternoon"] }],
      [day("centro"), day("centro")],
      env({ isOpen: (_, d) => d === 1, fixed: (d, slot) => d === 1 && slot === "morning" }),
    );
    expect([...plan.at.entries()]).toEqual([[slotKey(1, "afternoon"), "museu"]]);
  });

  it("pulls a day to the region of a far request (the rest of the day is then filled nearby)", () => {
    const plan = planAnchors([{ id: "x", kind: "beach", region: "sul", slots: ["morning"] }], [day("norte")], env());
    expect(plan.regions.get(0)).toBe("sul");
  });

  it("puts what does not fit in `unplaced`", () => {
    const many = Array.from({ length: 4 }, (_, i) => ({ id: `bar-${i}`, kind: "bar", region: "centro", slots: ["night" as const] }));
    const plan = planAnchors(many, [day("centro", { slots: ["morning", "night"] }), day("centro", { slots: ["night"] })], env());
    expect(plan.at.size).toBe(2);
    expect(plan.unplaced).toEqual(["bar-2", "bar-3"]);
  });

  it("prefers the drier day for a beach and keeps the arrival day light", () => {
    const plan = planAnchors([{ id: "praia", kind: "beach", region: "sul", slots: ["morning"] }], [day("sul", { edge: true, rainChance: 10 }), day("sul", { rainChance: 70 }), day("sul", { rainChance: 20 })], env());
    expect(plan.at.get(slotKey(2, "morning"))).toBe("praia");
  });
});

// ---------------------------------------------------------------- engine (real data, Florianópolis)

const t: TripParams = { ...DEFAULTS, dias: 4, mes: 3 };
const build = (trip: TripParams, pins?: string): Itinerary => buildItinerary(trip, buildVersions(trip)[0]!, { pins: parsePins(pins), today: "2026-11-09" });
const stops = (it: Itinerary) => it.days.flatMap((d, i) => d.stops.map((s) => ({ ...s, day: i })));

describe("Não quero perder (quero=…)", () => {
  const asked: TripParams = { ...t, quero: ["ponte-hercilio-luz", "bairro-jurere", "praia-da-armacao"] };
  const it0 = build(asked);

  it("puts every request in the trip, marked and explained", () => {
    const requested = stops(it0).filter((s) => s.requested);
    expect(requested.map((s) => s.place.id).sort()).toEqual(["bairro-jurere", "ponte-hercilio-luz", "praia-da-armacao"]);
    for (const s of requested) expect(s.why[0]).toMatch(/^Você pediu/);
    expect(it0.requested.sort()).toEqual(["bairro-jurere", "ponte-hercilio-luz", "praia-da-armacao"]);
    expect(it0.unplaced).toEqual([]);
  });

  it("shows a neighborhood as a stroll, free, in the morning or afternoon", () => {
    const stroll = stops(it0).find((s) => s.place.id === "bairro-jurere")!;
    expect(stroll.place.name).toBe("Passeio por Jurerê");
    expect(["morning", "afternoon"]).toContain(stroll.slot);
    expect(placePrice(stroll.place, "conforto").kind).toBe("free");
    expect(catalogOf("florianopolis").some((c) => c.id === "bairro-jurere" && c.stroll)).toBe(true);
  });

  it("fills the rest of a request's day close to it", () => {
    const beach = stops(it0).find((s) => s.place.id === "praia-da-armacao")!;
    const sameDay = it0.days[beach.day]!.stops.filter((s) => s !== it0.days[beach.day]!.stops.find((x) => x.place.id === beach.place.id) && s.place.kind !== "restaurant");
    for (const s of sameDay) expect(haversineKm(s.place.geo, beach.place.geo)).toBeLessThan(25);
  });

  it("keeps the requests when the number of days changes", () => {
    const longer = build({ ...asked, dias: 6 });
    expect(longer.requested.sort()).toEqual(["bairro-jurere", "ponte-hercilio-luz", "praia-da-armacao"]);
  });

  it("lets what was fixed by hand win, and a swapped-away request is not forced back", () => {
    const beach = stops(it0).find((s) => s.place.id === "praia-da-armacao")!;
    const other = it0.days[beach.day]!.stops.find((s) => s.place.id === beach.place.id)!.swapTo!;
    const swapped = build({ ...asked, quero: asked.quero.filter((id) => id !== "praia-da-armacao") }, encodePins(swapPins(it0, beach.day, { slot: beach.slot }, other)));
    expect(stops(swapped).some((s) => s.place.id === "praia-da-armacao")).toBe(false);
    // Reproducing the itinerary from its own pins keeps every request where it was.
    expect(build(asked, encodePins(pinsOf(it0))).days.map((d) => d.stops.map((s) => s.place.id))).toEqual(it0.days.map((d) => d.stops.map((s) => s.place.id)));
  });

  it("opens an afternoon on a regular day for a request that fits nowhere else, and keeps it on rebuild", () => {
    const five: TripParams = { ...t, quero: ["ponte-hercilio-luz", "bairro-jurere", "praia-da-armacao", "mirante-da-lagoa-da-conceicao", "bairro-ribeirao-da-ilha"] };
    const full = build(five);
    expect(full.unplaced).toEqual([]);
    const afternoon = full.days.findIndex((d) => d.slots.includes("afternoon"));
    expect(afternoon).toBeGreaterThan(0);
    expect(afternoon).toBeLessThan(full.days.length - 1);
    expect(build(five, encodePins(pinsOf(full))).days.map((d) => d.stops.map((s) => s.place.id))).toEqual(full.days.map((d) => d.stops.map((s) => s.place.id)));
  });

  it("names a neighborhood called Centro with its city", () => {
    const urubici = buildItinerary({ ...DEFAULTS, destino: "urubici", dias: 3, mes: 7, quero: ["bairro-centro"] }, buildVersions({ ...DEFAULTS, destino: "urubici", dias: 3, mes: 7, quero: ["bairro-centro"] })[0]!, { today: "2026-11-09" });
    expect(stops(urubici).find((s) => s.requested)?.place.name).toBe("Passeio pelo Centro de Urubici");
  });

  it("lists what did not fit, and ignores unknown ids", () => {
    const tooMany: TripParams = { ...t, dias: 1, quero: ["mirante-da-lagoa-da-conceicao", "praia-da-armacao", "praia-do-campeche", "jurere", "ponte-hercilio-luz", "nao-existe"] };
    const one = build(tooMany);
    expect(one.unplaced.length).toBeGreaterThan(0);
    expect(one.unplaced.map((u) => u.id)).not.toContain("nao-existe");
    expect(one.requested.length + one.unplaced.length).toBe(5);
  });

  it("adds a line only for paid requests, and puts the lodging near the requests", () => {
    const free = buildVersions({ ...t, quero: ["praia-da-armacao", "bairro-jurere"] })[0]!;
    expect(free.costs.lines.some((l) => l.key === "requested")).toBe(false);
    const paid = buildVersions({ ...t, quero: ["ponte-hercilio-luz"] })[0]!;
    const ticket = placePrice(catalogOf("florianopolis").find((c) => c.id === "ponte-hercilio-luz") as never, paid.category);
    expect(paid.costs.lines.some((l) => l.key === "requested")).toBe(ticket.kind === "range");
    // Requests all in the north: the main version's base is in the north or next to it.
    const north = buildVersions({ ...t, quero: ["jurere", "bairro-jurere", "bairro-santo-antonio-de-lisboa"] })[0]!;
    expect(["norte", "leste", "centro"]).toContain(north.region);
  });
});
