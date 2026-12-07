import { describe, expect, it } from "vitest";
import { addPins, buildItinerary, buildVersions, catalogOf, encodePins, FREE_SLOT, moveTargets, movePins, parsePins, pinsOf, roleFor, setSlotPins, type Itinerary, type Pins } from "./engine";
import { haversineKm } from "./cities";
import type { TripParams } from "./params";
import { DEFAULTS } from "./query";

const t: TripParams = { ...DEFAULTS, dias: 4, mes: 3 };
const version = buildVersions(t)[0]!;
const build = (pins?: Pins): Itinerary => buildItinerary(t, version, { pins: pins && parsePins(encodePins(pins)), today: "2026-11-09" });
const before = build();
const ids = (it: Itinerary) => it.days.flatMap((d) => d.stops.map((s) => s.place.id));
const at = (it: Itinerary, day: number, slot: string) => it.days[day]!.stops.find((s) => s.slot === slot)?.place.id;

describe("editing the itinerary (fixo in the URL)", () => {
  it("reproduces the itinerary from its own pins", () => {
    expect(ids(build(pinsOf(before)))).toEqual(ids(before));
  });

  it("leaves a slot free on purpose, and the engine does not fill it", () => {
    const slot = before.days[1]!.stops[0]!.slot;
    const after = build(setSlotPins(before, { day: 1, slot }, FREE_SLOT));
    expect(after.days[1]!.free).toEqual([slot]);
    expect(at(after, 1, slot)).toBeUndefined();
    expect(encodePins(pinsOf(after))).toContain(FREE_SLOT);
    // "Sugerir algo" gives the slot back to the engine.
    expect(at(build(setSlotPins(after, { day: 1, slot }, null)), 1, slot)).toBeDefined();
  });

  it("moves a stop to another day by exchanging the two slots", () => {
    const a = { day: 1, slot: "morning" as const };
    const b = { day: 2, slot: "morning" as const };
    const after = build(movePins(before, a, b));
    expect(at(after, 2, "morning")).toBe(at(before, 1, "morning"));
    expect(at(after, 1, "morning")).toBe(at(before, 2, "morning"));
    expect(new Set(ids(after)).size).toBe(ids(after).length); // no place twice
  });

  it("only offers slots that fit the place (a restaurant is never a morning program)", () => {
    const lunch = before.days[1]!.stops.find((s) => s.slot === "lunch")!;
    const targets = moveTargets(before, { day: 1, slot: "lunch" });
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.every((r) => r.slot === "lunch" || r.slot === "dinner")).toBe(true);
    expect(roleFor("morning", lunch.place)).toBeNull();
  });

  it("adds a place from the catalog; if it was elsewhere, that slot is filled again", () => {
    const used = new Set(ids(before));
    const beach = catalogOf("florianopolis").find((p) => p.kind === "beach" && !used.has(p.id))!;
    const added = build(addPins(before, { day: 1, slot: "morning" }, beach.id));
    expect(at(added, 1, "morning")).toBe(beach.id);
    const again = build(addPins(added, { day: 2, slot: "morning" }, beach.id));
    expect(at(again, 2, "morning")).toBe(beach.id);
    expect(at(again, 1, "morning")).not.toBe(beach.id);
    expect(ids(again).filter((id) => id === beach.id)).toHaveLength(1);
  });

  it("warns about a long ride to a place the traveler added", () => {
    const bus: TripParams = { ...t, locomocao: "public_transit" };
    const v = buildVersions(bus)[0]!;
    const it0 = buildItinerary(bus, v, { today: "2026-11-09" });
    const farthest = catalogOf("florianopolis")
      .filter((p) => p.kind === "beach")
      .sort((x, y) => haversineKm(it0.baseGeo, y.geo) - haversineKm(it0.baseGeo, x.geo))[0]!;
    const after = buildItinerary(bus, v, { pins: addPins(it0, { day: 1, slot: "morning" }, farthest.id), today: "2026-11-09" });
    const stop = after.days[1]!.stops.find((s) => s.slot === "morning")!;
    expect(stop.place.id).toBe(farthest.id);
    expect(stop.travel!.minutes).toBeGreaterThan(45);
    expect(stop.notes).toContain(`~${stop.travel!.minutes} min do programa anterior`);
    // A place the engine picked itself carries no edit note (a curated place notice, like an island's quota, is not one).
    expect(it0.days.flatMap((d) => d.stops).every((s) => s.notes.every((n) => !/programa anterior|Escolha sua|mantivemos porque/.test(n)))).toBe(true);
  });

  it("keeps links shared before the edit tools working", () => {
    const old = encodePins(pinsOf(before)); // same grammar: "_" engine, slug pinned
    expect(ids(build(parsePins(old)))).toEqual(ids(before));
  });
});

describe("open the day elsewhere", () => {
  it("routes the day in Google Maps from the lodging through the stops in order, and opens Waze", async () => {
    const { dayRouteUrl, wazeUrl } = await import("./engine");
    const day = before.days[1]!;
    const url = new URL(dayRouteUrl(before.baseGeo, day.stops.map((s) => s.place.geo))!);
    // 5 decimals (~1 m): the PDF's QR code of the day stays small.
    const ll = (p: { lat: number; lng: number }) => `${+p.lat.toFixed(5)},${+p.lng.toFixed(5)}`;
    expect(url.searchParams.get("origin")).toBe(ll(before.baseGeo));
    const last = day.stops.at(-1)!.place.geo;
    expect(url.searchParams.get("destination")).toBe(ll(last));
    expect(url.searchParams.get("waypoints")?.split("|")).toHaveLength(day.stops.length - 1);
    expect(dayRouteUrl(before.baseGeo, [])).toBeNull();
    expect(wazeUrl({ lat: -27.5, lng: -48.5 })).toBe("https://waze.com/ul?ll=-27.5,-48.5&navigate=yes");
  });
});

describe("Já tenho reserva (hotel and ticket times)", () => {
  it("uses the traveler's hotel as the base and fits day 1 and the last day to the tickets", async () => {
    const { destinationData } = await import("./registry");
    const hotel = destinationData("florianopolis").places.lodging[0]!;
    const booked: TripParams = { ...t, hosp: hotel.id, chega: "15:00", parte: "13:00", chegada: "flight" };
    const v = buildVersions(booked)[0]!;
    const it0 = buildItinerary(booked, v, { today: "2026-11-09" });
    expect(it0.ownLodging?.id).toBe(hotel.id);
    expect(it0.baseGeo).toEqual(hotel.geo);
    // Landing 15:00 + 2 h: nothing before 17:00 on day 1.
    expect(it0.days[0]!.stops.every((s) => Number(s.start.slice(0, 2)) >= 17)).toBe(true);
    // Flight home at 13:00: leave for the airport so that transfer + check-in end at 13:00.
    expect(it0.departure?.assumed).toBe(false);
    expect(it0.departure!.leaveAt < "13:00").toBe(true);
    expect(it0.days.at(-1)!.stops.every((s) => s.end <= "10:00")).toBe(true);
  });

  it("re-plans the whole trip from a hotel in another region (days, version name), and back when removed", async () => {
    const { destinationData } = await import("./registry");
    const data = destinationData("florianopolis");
    const plain = buildVersions(t)[0]!;
    const far = data.places.lodging.find((l) => l.region && l.region !== plain.region && l.region !== "continente" && l.region !== "centro")!;
    expect(far, "um hotel numa região diferente da versão").toBeDefined();
    const booked: TripParams = { ...t, hosp: far.id };
    const v = buildVersions(booked)[0]!;
    expect(v.baseName).toBe(far.name);
    expect(v.region).toBe(far.region);
    expect(v.reasons.some((r) => r.includes(far.name))).toBe(true);
    const withHotel = buildItinerary(booked, v, { today: "2026-11-09" });
    const without = buildItinerary(t, plain, { today: "2026-11-09" });
    // The day regions follow the hotel: at least one day changes region, and day 1 starts from the hotel.
    expect(withHotel.days.map((d) => d.region)).not.toEqual(without.days.map((d) => d.region));
    expect(withHotel.days[0]!.region).toBe(far.region);
    expect(withHotel.baseGeo).toEqual(far.geo);
  });

  it("ignores an unknown hotel id and malformed times", async () => {
    const { decodeTrip } = await import("./trip");
    expect(decodeTrip({ hosp: "../x", chega: "25:00", parte: "9h" })).toMatchObject({ hosp: undefined, chega: undefined, parte: undefined });
    const it0 = buildItinerary({ ...t, hosp: "nao-existe" }, version, { today: "2026-11-09" });
    expect(it0.ownLodging).toBeNull();
  });
});

describe("search-only places (Overture)", () => {
  it("are searchable and usable when picked, but never recommended by the engine", async () => {
    const { destinationData } = await import("./registry");
    const data = destinationData("florianopolis");
    expect(data.extras.size).toBeGreaterThan(1000);
    // The engine alone: no search-only place in any day.
    expect(ids(before).some((id) => data.extras.has(id))).toBe(false);
    const extra = catalogOf("florianopolis").find((p) => p.source === "overture" && p.kind === "restaurant")!;
    expect(extra.locality).toBeTruthy();
    const added = build(addPins(before, { day: 1, slot: "lunch" }, extra.id));
    expect(at(added, 1, "lunch")).toBe(extra.id);
  });

  it("a booked hotel from Overture becomes the base", async () => {
    const { destinationData } = await import("./registry");
    const hotel = [...destinationData("florianopolis").extras.values()].find((p) => p.kind === "lodging")!;
    const booked = buildItinerary({ ...t, hosp: hotel.id }, version, { today: "2026-11-09" });
    expect(booked.ownLodging?.id).toBe(hotel.id);
    expect(booked.baseGeo).toEqual(hotel.geo);
  });
});
