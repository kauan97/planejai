/**
 * "Reservar": search links already filled in (dates, people, place). The builders list every channel we know;
 * `withPartners` decides what the screen shows: since 28/12/2026 only links that pay us, plus the few in
 * PLAIN_ALLOWED. The engine's recommendation (neighborhood, arrival mode) never depends on these links.
 *
 * Formats checked on 30/11/2026: Airbnb, Hostelworld and Google Voos confirmed
 * live; DeÔnibus on 28/12/2026 (only stretches in `data/br/deonibus.json`, see import/deonibus-run.ts); Booking, Hoteis.com and Skyscanner inferred from third-party docs (their sites block robots).
 * They change without notice: recheck them periodically (docs/CONTEXTO.md, pendências).
 */
import { AFFILIATES, type ProgramId } from "./affiliates";
import { normalizeName, type BusLeg, type BusPlan } from "./origins";

/** `affiliate`: the link carries our affiliate id (only then the screen mentions a commission). */
/** `route`: one ticket of a bus trip that needs more than the direct one ("Caraguatatuba → São Paulo"). */
export type BookingLink = { id: ProgramId; label: string; url: string; affiliate?: boolean; route?: string };

/** Shown even without a commission (tech lead, 28/12/2026): lodging and car rental would be left without a real option. */
const PLAIN_ALLOWED: ReadonlySet<ProgramId> = new Set<ProgramId>(["booking", "airbnb", "rentcars"]);

/**
 * What the screen shows (tech lead, 28/12/2026; replaces "same buttons with or without a partner"): links with
 * our tracked id, marked, plus PLAIN_ALLOWED. The others stay hidden and come back by themselves once the
 * program enters AFFILIATES. Order = the builders' fixed order, never the commission; at most 2 per block.
 */
export function withPartners(links: BookingLink[]): BookingLink[] {
  return links
    .flatMap((l): BookingLink[] => {
      const tracked = AFFILIATES[l.id]?.wrap(l.url) ?? null;
      if (tracked) return [{ ...l, url: tracked, affiliate: true }];
      return PLAIN_ALLOWED.has(l.id) ? [l] : [];
    })
    .slice(0, 2);
}

/** Booking page of a paid program or a ticketed sight (tours.json `book`): the place's own page, hidden until the program approves us. */
export function ticketLink(url: string | undefined): BookingLink | null {
  if (!url || !/^https:\/\/www\.civitatis\.com\//.test(url)) return null;
  return withPartners([{ id: "civitatis", label: "Civitatis", url }])[0] ?? null;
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
  // Fixed order: Booking (rooms and the 7+ filter), Hostelworld on budget trips where we know its city id,
  // then Airbnb (whole homes). withPartners keeps the first two it can show: with Hostelworld hidden, Airbnb.
  const hostel: BookingLink[] =
    q.budgetTravel && q.hostelworldCity
      ? [{
          id: "hostelworld",
          label: "Hostelworld",
          url: `https://www.hostelworld.com/pt/pwa/s?${new URLSearchParams({ q: `${q.hostelworldCity.name}, Brasil`, country: "Brasil", city: q.hostelworldCity.name, type: "city", id: String(q.hostelworldCity.id), from: q.checkin, to: q.checkout, guests: String(q.adults + q.kidAges.length), page: "1" })}`,
        }]
      : [];
  return [
    { id: "booking", label: "Booking", url: `https://www.booking.com/searchresults.pt-br.html?${booking}` },
    ...hostel,
    { id: "airbnb", label: "Airbnb", url: `https://www.airbnb.com.br/s/${encodeURIComponent(`${q.city}--${q.uf}`)}/homes?${airbnb}` },
  ];
}

export type TripQuery =
  | { mode: "flight"; from: string; to: string; depart: string; back: string; adults: number; kidAges: number[]; lang?: "pt" | "es" }
  | {
      mode: "bus";
      fromCity: string;
      fromUf: string;
      toCity: string;
      toUf: string;
      depart: string;
      back: string;
      /** Tickets checked by `npm run data:deonibus` (sitemap + buses on sale). Without them, no link. */
      plan: BusPlan | undefined;
    };

const yymmdd = (iso: string) => iso.slice(2).replace(/-/g, "");
const ddmmyyyy = (iso: string) => iso.split("-").reverse().join("/");

/** The page of one checked ticket. The return date goes only when the way back has a page too. */
const deonibusUrl = (l: BusLeg, depart: string, back: string) =>
  `https://deonibus.com/passagens-de-onibus/${l.from}/${l.to}?${new URLSearchParams({ departureDate: ddmmyyyy(depart), ...(l.back ? { returnDate: ddmmyyyy(back) } : {}) })}`;
/** One ticket, from the traveler's city to the destination: the only case any marketplace covers with one link. */
export const isDirectBus = (plan: BusPlan, toCity: string) => !plan.start && plan.legs.length === 1 && plan.legs[0]!.arrives === toCity;
/** "São José dos Pinhais", "PR" → "sao-jose-dos-pinhais-pr" (Buser city slugs). */
export const citySlug = (city: string, uf: string) => `${normalizeName(city).replace(/ /g, "-")}-${uf.toLowerCase()}`;

export function tripLinks(q: TripQuery): BookingLink[] {
  if (q.mode === "flight") {
    const sky = new URLSearchParams({ adultsv2: String(q.adults), cabinclass: "economy", rtn: "1" });
    if (q.kidAges.length) sky.set("childrenv2", q.kidAges.join("|"));
    return [
      // Google's own product name per language: "Google Voos" in Brazil, "Google Vuelos" in Spanish.
      { id: "google-voos", label: q.lang === "es" ? "Google Vuelos" : "Google Voos", url: `https://www.google.com/travel/flights?q=${encodeURIComponent(`Flights to ${q.to} from ${q.from} on ${q.depart} through ${q.back}`)}&hl=${q.lang === "es" ? "es-419" : "pt-BR"}&curr=BRL` },
      { id: "skyscanner", label: "Skyscanner", url: `https://www.skyscanner.com.br/transporte/passagens-aereas/${q.from.toLowerCase()}/${q.to.toLowerCase()}/${yymmdd(q.depart)}/${yymmdd(q.back)}/?${sky}` },
    ];
  }
  // Never a guessed URL (28/12/2026: Caraguatatuba → Balneário Camboriú was a 404): only routes that were on sale.
  const plan = q.plan;
  if (!plan) return [];
  // A direct route: DeÔnibus (Awin partner), then Buser, another model (charter by app), whose page always opens.
  if (isDirectBus(plan, q.toCity))
    return [
      { id: "deonibus", label: "DeÔnibus", url: deonibusUrl(plan.legs[0]!, q.depart, q.back) },
      { id: "buser", label: "Buser", url: `https://www.buser.com.br/onibus/${citySlug(q.fromCity, q.fromUf)}/${citySlug(q.toCity, q.toUf)}?ida=${q.depart}` },
    ];
  // One button per ticket.
  return plan.legs.map((l) => ({ id: "deonibus" as const, label: "DeÔnibus", route: `${l.leaves} → ${l.arrives}`, url: deonibusUrl(l, q.depart, q.back) }));
}

/**
 * Car rental at the arrival airport, for the versions that plan a rented car (04/12/2026). Fixed order:
 * Rentcars (Brazilian, compares Localiza, Movida, Unidas, Foco; plain link until Awin approves us), then
 * QEEQ (Travelpayouts partner; its tracked links are per page, see PAGE_LINKS in affiliates.ts). No dates: QEEQ's link is
 * a fixed page and Rentcars blocks robots, so its search format could not be checked.
 * Rentcars URLs: its pt-br airport pages, confirmed by the tech lead in a browser on 04/12/2026 (the site
 * blocks robots, so automated checks get a 403).
 */
const CAR_PAGES: Record<string, { city: string; rentcars: string; qeeq: string }> = {
  FLN: {
    city: "Florianópolis",
    rentcars: "https://www.rentcars.com/pt-br/aeroportos/brasil/fln-hercilio-luz-florianopolis-santa-catarina",
    qeeq: "https://www.qeeq.com/locations/airports/car-rental-florianopolis-airport-id-98662",
  },
  NVT: {
    city: "Navegantes",
    rentcars: "https://www.rentcars.com/pt-br/aeroportos/brasil/nvt-ministro-victor-konder-navegantes-santa-catarina",
    qeeq: "https://www.qeeq.com/locations/airports/car-rental-navegantes-airport-id-98422",
  },
};

/** City of the pickup airport ("Alugar carro em Florianópolis" for who does not land there). */
export const carPickupCity = (iata: string | undefined): string | null => (iata ? CAR_PAGES[iata]?.city ?? null : null);

export function carLinks(iata: string | undefined): BookingLink[] {
  const pages = iata ? CAR_PAGES[iata] : undefined;
  if (!pages) return [];
  return [
    { id: "rentcars", label: "Rentcars", url: pages.rentcars },
    { id: "qeeq", label: "QEEQ", url: pages.qeeq },
  ];
}

/**
 * Travel insurance, only for travelers from Brazil (12/12/2026): optional on a domestic trip, so one line in
 * "Antes de ir", never a block. Melhor Seguro (Awin) compares insurers; the search comes filled in:
 * /search/<region>/<from>/<to>/<ages>/<false>/ALL, region 2 = Brasil (checked in a browser on 12/12/2026),
 * one age per traveler. Children go with their real ages; we do not know the adults' ages, so the item text
 * asks to check them there (30 for adults, 60 for older travelers: the lowest age of each band we know of).
 */
export function insuranceLinks(q: { depart: string; back: string; adults: number; seniors: number; kidAges: number[] }): BookingLink[] {
  const ages = [...Array<number>(q.adults).fill(30), ...Array<number>(q.seniors).fill(60), ...q.kidAges];
  return [{ id: "melhor-seguro", label: "Melhor Seguro", url: `https://melhorseguro.com.br/search/2/${q.depart}/${q.back}/${ages.join(",")}/false/ALL` }];
}

/**
 * eSIM for travelers from abroad (04/12/2026): Brazilian numbers are not needed by Brazilians, but
 * Argentines, Uruguayans, Paraguayans and Chileans land without data. Fixed order by how well known the
 * brand is, not by commission: Airalo, then Saily. No price here: the plans and prices live on their sites.
 */
export function esimLinks(): BookingLink[] {
  return [
    { id: "airalo", label: "Airalo", url: "https://www.airalo.com/brazil-esim" },
    { id: "saily", label: "Saily", url: "https://saily.com/esim-brazil/" },
  ];
}
