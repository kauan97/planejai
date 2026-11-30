/**
 * "Minhas viagens" (Fase 1, without an account): trips saved on this device only. Each entry keeps
 * the itinerary URL state (the query string, which already carries swaps and edits), never the
 * computed itinerary: opening it runs the engine again with today's data. Google login, later,
 * syncs these entries across devices. No zod (browser bundle); every storage call is guarded.
 */
import type { DestinationId } from "../data/destinations";

export type SavedTrip = {
  id: string;
  /** The traveler's own name for it ("Floripa com a Ana"); defaults to destination + month. */
  name: string;
  /** Query string of /prototipo/roteiro (without "?"), the whole state of the trip. */
  query: string;
  destino: DestinationId | "auto";
  dias: number;
  /** 1–12, or null when the trip has exact dates only. */
  mes: number | null;
  inicio: string | null;
  people: number;
  createdAt: string;
  updatedAt: string;
  /** "Já tenho reserva": personal details that never go into the URL (flight numbers, the hotel as typed). */
  booking?: MyBooking;
};

export type MyBooking = {
  lodging: { name: string; placeId: string | null } | null;
  arrival: { time: string | null; number: string | null } | null;
  departure: { time: string | null; number: string | null } | null;
};

export type TripStorage = Pick<Storage, "getItem" | "setItem">;

const KEY = "planejai:viagens:v1";
/** Above this the list stops growing (the oldest are kept; the traveler deletes what is gone). */
export const MAX_SAVED = 50;

const storage = (): TripStorage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

const isTrip = (v: unknown): v is SavedTrip => {
  const t = v as SavedTrip;
  return typeof t === "object" && t !== null && typeof t.id === "string" && typeof t.name === "string" && typeof t.query === "string" && typeof t.updatedAt === "string";
};

export function listTrips(store: TripStorage | null = storage()): SavedTrip[] {
  try {
    const raw = store?.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isTrip) : [];
  } catch {
    return [];
  }
}

function write(trips: SavedTrip[], store: TripStorage | null): boolean {
  try {
    if (!store) return false;
    store.setItem(KEY, JSON.stringify(trips));
    // Other tabs and the header link learn about it through the "storage" event; this tab through ours.
    if (typeof window !== "undefined") window.dispatchEvent(new Event("planejai:viagens"));
    return true;
  } catch {
    return false; // full or blocked storage: the caller says it could not save
  }
}

export const getTrip = (id: string, store: TripStorage | null = storage()) => listTrips(store).find((t) => t.id === id) ?? null;

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10));

export type TripFacts = Omit<SavedTrip, "id" | "name" | "createdAt" | "updatedAt"> & { name?: string };

/** Saves a new trip; returns it, or null when the device would not store it. */
export function saveTrip(facts: TripFacts, defaultName: string, now = new Date().toISOString(), store: TripStorage | null = storage()): SavedTrip | null {
  const trips = listTrips(store);
  if (trips.length >= MAX_SAVED) return null;
  const trip: SavedTrip = { ...facts, id: newId(), name: facts.name ?? defaultName, createdAt: now, updatedAt: now };
  return write([trip, ...trips], store) ? trip : null;
}

/** Keeps a saved trip in step with the screen (every swap or edit rewrites the URL). */
export function updateTrip(id: string, patch: Partial<Omit<SavedTrip, "id" | "createdAt">>, now = new Date().toISOString(), store: TripStorage | null = storage()): boolean {
  const trips = listTrips(store);
  const i = trips.findIndex((t) => t.id === id);
  if (i < 0) return false;
  const current = trips[i]!;
  const changed = Object.entries(patch).some(([k, v]) => current[k as keyof SavedTrip] !== v);
  if (!changed) return true;
  trips[i] = { ...current, ...patch, updatedAt: now };
  return write(trips, store);
}

export const renameTrip = (id: string, name: string, now?: string, store?: TripStorage | null) => updateTrip(id, { name: name.trim().slice(0, 60) || "Minha viagem" }, now, store ?? storage());

export function duplicateTrip(id: string, now = new Date().toISOString(), store: TripStorage | null = storage()): SavedTrip | null {
  const original = getTrip(id, store);
  if (!original) return null;
  const { id: _id, createdAt: _c, updatedAt: _u, ...facts } = original;
  return saveTrip({ ...facts, name: `${original.name} (cópia)` }, original.name, now, store);
}

export function deleteTrip(id: string, store: TripStorage | null = storage()): boolean {
  const trips = listTrips(store);
  return write(
    trips.filter((t) => t.id !== id),
    store,
  );
}

/** Next trips first (by date or month from today), then the ones already past, most recent first. */
export function sortTrips(trips: SavedTrip[], today: string): SavedTrip[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const when = (t: SavedTrip) => (t.inicio ? t.inicio : t.mes ? `${t.mes >= month ? year : year + 1}-${String(t.mes).padStart(2, "0")}-01` : "9999-12-31");
  return [...trips].sort((a, b) => when(a).localeCompare(when(b)) || b.updatedAt.localeCompare(a.updatedAt));
}
