/**
 * "Reservar": search links already filled in (dates, people, place) for the big channels. Plain search
 * links for now; when the affiliate programs approve us, the same builders take the affiliate id
 * and the screen says "podemos ganhar comissão; o preço não muda". The engine's recommendation
 * (neighborhood, arrival mode) never depends on these links.
 *
 * Formats checked on 30/11/2026: Airbnb, Hostelworld, Google Voos and the ClickBus route confirmed
 * live; Booking, Hoteis.com and Skyscanner inferred from third-party docs (their sites block robots).
 * They change without notice: recheck them periodically (docs/CONTEXTO.md, pendências).
 */
import { AFFILIATES, type ProgramId } from "./affiliates";
import { normalizeName } from "./origins";

/** `affiliate`: the link carries our affiliate id (only then the screen mentions a commission). */
export type BookingLink = { id: ProgramId; label: string; url: string; affiliate?: boolean };

/**
 * The same buttons with or without a partner (decision of 04/12/2026, product + UX): a program that
 * approved us only swaps the link for our tracked one and marks it. Order = the builders' fixed order,
 * never the commission; at most 2 per block.
 */
export function withPartners(links: BookingLink[]): BookingLink[] {
  return links.slice(0, 2).map((l) => {
    const a = AFFILIATES[l.id];
    return a ? { ...l, url: a.wrap(l.url), affiliate: true } : l;
  });
}

/** Minimum guest rating of the lodging searches (0–10 scale, tech lead's rule of 03/12/2026). */
export const MIN_REVIEW_SCORE = 7;

/**
 * Rooms for the group: a couple or a family shares one room (children sleep with the adults); otherwise
 * one room per two adults (4 friends → 2 rooms; two couples with children → 2 rooms).
 */
export function roomsFor(adults: number): number {
  if (adults <= 2) return 1;
  return Math.ceil(adults / 2);
}

export type StayQuery = {
  /** "Lagoa da Conceição, Florianópolis" — what the traveler would type. */
  place: string;
  city: string;
  uf: string;
  checkin: string;
  checkout: string;
  adults: number;
  kidAges: number[];
  pets: boolean;
  /** Rooms to search for (roomsFor). */
  rooms: number;
  /** Hostelworld city id (only where we looked it up). */
  hostelworldCity?: { id: number; name: string } | null;
  budgetTravel?: boolean;
};

export function stayLinks(q: StayQuery): BookingLink[] {
  // Booking: rooms, ages and "Nota 7+" (nflt=review_score=70, the site's own rating filter).
  const booking = new URLSearchParams({ ss: q.place, checkin: q.checkin, checkout: q.checkout, group_adults: String(q.adults), group_children: String(q.kidAges.length), no_rooms: String(q.rooms), selected_currency: "BRL", nflt: `review_score=${MIN_REVIEW_SCORE * 10}` });
  for (const age of q.kidAges) booking.append("age", String(age));
  // Airbnb: children are 2–12, infants under 2; teenagers count as adults.
  const airbnb = new URLSearchParams({
    checkin: q.checkin,
    checkout: q.checkout,
    adults: String(q.adults + q.kidAges.filter((a) => a >= 13).length),
    children: String(q.kidAges.filter((a) => a >= 2 && a <= 12).length),
    infants: String(q.kidAges.filter((a) => a < 2).length),
    pets: q.pets ? "1" : "0",
  });
  // Fixed order: Booking (rooms and the 7+ filter), then Airbnb (whole homes); Hostelworld takes the
  // second place for budget trips where we know its city id. Hoteis.com left on 04/12/2026 (max 2 buttons).
  const second: BookingLink =
    q.budgetTravel && q.hostelworldCity
      ? {
          id: "hostelworld",
          label: "Hostelworld",
          url: `https://www.hostelworld.com/pt/pwa/s?${new URLSearchParams({ q: `${q.hostelworldCity.name}, Brasil`, country: "Brasil", city: q.hostelworldCity.name, type: "city", id: String(q.hostelworldCity.id), from: q.checkin, to: q.checkout, guests: String(q.adults + q.kidAges.length), page: "1" })}`,
        }
      : { id: "airbnb", label: "Airbnb", url: `https://www.airbnb.com.br/s/${encodeURIComponent(`${q.city}--${q.uf}`)}/homes?${airbnb}` };
  return [{ id: "booking", label: "Booking", url: `https://www.booking.com/searchresults.pt-br.html?${booking}` }, second];
}

export type TripQuery =
  | { mode: "flight"; from: string; to: string; depart: string; back: string; adults: number; kidAges: number[] }
  | { mode: "bus"; fromCity: string; fromUf: string; toCity: string; toUf: string; depart: string; back: string };

const yymmdd = (iso: string) => iso.slice(2).replace(/-/g, "");
/** "São José dos Pinhais", "PR" → "sao-jose-dos-pinhais-pr" (ClickBus and Buser city slugs). */
export const citySlug = (city: string, uf: string) => `${normalizeName(city).replace(/ /g, "-")}-${uf.toLowerCase()}`;

export function tripLinks(q: TripQuery): BookingLink[] {
  if (q.mode === "flight") {
    const sky = new URLSearchParams({ adultsv2: String(q.adults), cabinclass: "economy", rtn: "1" });
    if (q.kidAges.length) sky.set("childrenv2", q.kidAges.join("|"));
    return [
      { id: "google-voos", label: "Google Voos", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${q.to} from ${q.from} on ${q.depart} through ${q.back}`)}&hl=pt-BR&curr=BRL` },
      { id: "skyscanner", label: "Skyscanner", url: `https://www.skyscanner.com.br/transporte/passagens-aereas/${q.from.toLowerCase()}/${q.to.toLowerCase()}/${yymmdd(q.depart)}/${yymmdd(q.back)}/?${sky}` },
    ];
  }
  const from = citySlug(q.fromCity, q.fromUf);
  const to = citySlug(q.toCity, q.toUf);
  return [
    { id: "clickbus", label: "ClickBus", url: `https://www.clickbus.com.br/onibus/${from}/${to}?departureDate=${q.depart}` },
    { id: "buser", label: "Buser", url: `https://www.buser.com.br/onibus/${from}/${to}?ida=${q.depart}` },
  ];
}
