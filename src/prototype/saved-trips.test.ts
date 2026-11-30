import { describe, expect, it } from "vitest";
import { deleteTrip, duplicateTrip, getTrip, listTrips, MAX_SAVED, renameTrip, saveTrip, sortTrips, updateTrip, type TripStorage } from "./saved-trips";

const memory = (): TripStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const facts = { query: "destino=urubici&dias=3&mes=7", destino: "urubici" as const, dias: 3, mes: 7, inicio: null, people: 2 };

describe("Minhas viagens (on this device)", () => {
  it("saves, lists, renames, duplicates and deletes", () => {
    const store = memory();
    const a = saveTrip(facts, "Urubici em julho", "2026-11-30T10:00:00Z", store)!;
    expect(listTrips(store).map((t) => t.name)).toEqual(["Urubici em julho"]);
    expect(renameTrip(a.id, "  Frio a dois  ", "2026-11-30T11:00:00Z", store)).toBe(true);
    expect(getTrip(a.id, store)?.name).toBe("Frio a dois");
    const copy = duplicateTrip(a.id, "2026-11-30T12:00:00Z", store)!;
    expect(copy.name).toBe("Frio a dois (cópia)");
    expect(copy.query).toBe(facts.query);
    expect(deleteTrip(a.id, store)).toBe(true);
    expect(listTrips(store).map((t) => t.id)).toEqual([copy.id]);
  });

  it("follows the screen: an edit rewrites the saved state; no change keeps the date", () => {
    const store = memory();
    const a = saveTrip(facts, "x", "2026-11-30T10:00:00Z", store)!;
    updateTrip(a.id, { query: facts.query }, "2026-12-01T00:00:00Z", store);
    expect(getTrip(a.id, store)?.updatedAt).toBe("2026-11-30T10:00:00Z");
    updateTrip(a.id, { query: `${facts.query}&fixo=a~_` }, "2026-12-01T00:00:00Z", store);
    expect(getTrip(a.id, store)).toMatchObject({ query: `${facts.query}&fixo=a~_`, updatedAt: "2026-12-01T00:00:00Z" });
  });

  it("survives broken or blocked storage and has a ceiling", () => {
    const store = memory();
    store.data.set("planejai:viagens:v1", "{not json");
    expect(listTrips(store)).toEqual([]);
    expect(listTrips(null)).toEqual([]);
    expect(saveTrip(facts, "x", undefined, null)).toBeNull();
    const full = memory();
    for (let i = 0; i < MAX_SAVED; i++) saveTrip(facts, `v${i}`, undefined, full);
    expect(saveTrip(facts, "one too many", undefined, full)).toBeNull();
  });

  it("lists the next trips first (May before September, from November: next year's)", () => {
    const store = memory();
    saveTrip({ ...facts, mes: 9 }, "setembro", "2026-11-30T10:00:00Z", store);
    saveTrip({ ...facts, mes: 5 }, "maio", "2026-11-30T10:01:00Z", store);
    saveTrip({ ...facts, mes: 12 }, "dezembro", "2026-11-30T10:02:00Z", store);
    expect(sortTrips(listTrips(store), "2026-11-30").map((t) => t.name)).toEqual(["dezembro", "maio", "setembro"]);
  });
});
