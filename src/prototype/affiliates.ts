/**
 * Our affiliate ids, one per program. A booking link is shown ONLY when its program is monetized here
 * (tech lead's decision of 03/12/2026: never show an option that pays us nothing). Until a program
 * approves us, its id stays null and its button does not appear.
 *
 * These ids are public by nature (they travel in the link), so they live in the code. Never read by the
 * engine: the recommendation (neighborhood, arrival mode, places) cannot depend on a commission
 * (guarded by booking.test.ts).
 */
export type ProgramId = "booking" | "hoteis" | "airbnb" | "hostelworld" | "google-voos" | "skyscanner" | "aviasales" | "clickbus" | "buser" | "deonibus" | "civitatis";

export type Affiliate = {
  /** How the plain search URL becomes our tracked link. */
  wrap: (url: string) => string;
};

/**
 * Approved programs. Example, once Travelpayouts approves Booking:
 *   booking: { wrap: (url) => `https://tp.media/r?marker=<MARKER>&trs=<TRS>&p=<P>&u=${encodeURIComponent(url)}` },
 * (exact format from the program's dashboard; test the deep link on a phone before turning it on).
 */
export const AFFILIATES: Partial<Record<ProgramId, Affiliate>> = {};

export const isMonetized = (id: string): boolean => id in AFFILIATES;
