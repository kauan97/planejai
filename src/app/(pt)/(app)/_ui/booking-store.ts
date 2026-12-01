/**
 * What the traveler typed in the form's "Já tenho passagem ou hospedagem" that cannot go in the URL:
 * the hotel as typed and the flight/bus numbers. Kept only in this tab (sessionStorage) until the
 * itinerary's "Já tenho reserva" applies it to the trip saved on this device, then removed.
 */
export type PendingBooking = { lodging: string | null; arrivalNumber: string | null; departureNumber: string | null };

const KEY = "planejai:reserva";

export function savePendingBooking(b: PendingBooking): void {
  try {
    if (!b.lodging && !b.arrivalNumber && !b.departureNumber) sessionStorage.removeItem(KEY);
    else sessionStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    // Blocked storage: times and mode still travel in the URL; the hotel is asked again in the itinerary.
  }
}

/** Reads and removes the pending booking (applied once). */
export function takePendingBooking(): PendingBooking | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    return JSON.parse(raw) as PendingBooking;
  } catch {
    return null;
  }
}
