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
import { normalizeName } from "./origins";

/** `affiliate`: the link carries our affiliate id (only then the screen mentions a commission). Absent = plain search, as all are today. */
export type BookingLink = { id: string; label: string; url: string; affiliate?: boolean };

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
  /** Hostelworld city id (only where we looked it up). */
  hostelworldCity?: { id: number; name: string } | null;
  budgetTravel?: boolean;
};

export function stayLinks(q: StayQuery): BookingLink[] {
  const booking = new URLSearchParams({ ss: q.place, checkin: q.checkin, checkout: q.checkout, group_adults: String(q.adults), group_children: String(q.kidAges.length), no_rooms: "1", selected_currency: "BRL" });
  for (const age of q.kidAges) booking.append("age", String(age));
  const hoteis = new URLSearchParams({ destination: `${q.place}, Brasil`, startDate: q.checkin, endDate: q.checkout, adults: String(q.adults), rooms: "1" });
  if (q.kidAges.length) hoteis.set("children", q.kidAges.map((a) => `1_${a}`).join(","));
  // Airbnb: children are 2–12, infants under 2; teenagers count as adults.
  const airbnb = new URLSearchParams({
    checkin: q.checkin,
    checkout: q.checkout,
    adults: String(q.adults + q.kidAges.filter((a) => a >= 13).length),
    children: String(q.kidAges.filter((a) => a >= 2 && a <= 12).length),
    infants: String(q.kidAges.filter((a) => a < 2).length),
    pets: q.pets ? "1" : "0",
  });
  const links: BookingLink[] = [
    { id: "booking", label: "Booking", url: `https://www.booking.com/searchresults.pt-br.html?${booking}` },
    { id: "hoteis", label: "Hoteis.com", url: `https://www.hoteis.com/Hotel-Search?${hoteis}` },
    { id: "airbnb", label: "Airbnb", url: `https://www.airbnb.com.br/s/${encodeURIComponent(`${q.city}--${q.uf}`)}/homes?${airbnb}` },
  ];
  if (q.budgetTravel && q.hostelworldCity) {
    const hw = new URLSearchParams({ q: `${q.hostelworldCity.name}, Brasil`, country: "Brasil", city: q.hostelworldCity.name, type: "city", id: String(q.hostelworldCity.id), from: q.checkin, to: q.checkout, guests: String(q.adults + q.kidAges.length), page: "1" });
    links.unshift({ id: "hostelworld", label: "Hostelworld", url: `https://www.hostelworld.com/pt/pwa/s?${hw}` });
  }
  return links;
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
