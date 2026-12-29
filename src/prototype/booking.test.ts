import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { carLinks, carPickupCity, citySlug, esimLinks, insuranceLinks, MIN_REVIEW_SCORE, roomsFor, stayLinks, ticketLink, tripLinks, withPartners } from "./booking";
import { AFFILIATES, AWIN_PUBLISHER, PAGE_LINKS, TRAVELPAYOUTS_MARKER, type ProgramId } from "./affiliates";
import { DEONIBUS_FILE, DeonibusFile } from "../data/schemas";
import { DESTINATIONS, DESTINATION_IDS, type DestinationId } from "../data/destinations";
import { cityBase, GATEWAYS } from "../data/import/deonibus-plan";
import type { BusPlan } from "./origins";

const stay = { place: "Lagoa da Conceição, Florianópolis", city: "Florianópolis", uf: "SC", checkin: "2027-01-22", checkout: "2027-01-25", adults: 2, kidAges: [5, 1, 14], pets: true, rooms: 1 };

describe("Reservar: search links already filled in", () => {
  it("fills Booking with each child's age, and Airbnb with children, infants and pets", () => {
    const [booking, airbnb] = stayLinks(stay);
    const b = new URL(booking!.url).searchParams;
    expect(b.getAll("age")).toEqual(["5", "1", "14"]);
    expect(b.get("group_children")).toBe("3");
    const a = new URL(airbnb!.url);
    expect(a.pathname).toBe("/s/Florian%C3%B3polis--SC/homes");
    expect(Object.fromEntries(a.searchParams)).toMatchObject({ adults: "3", children: "1", infants: "1", pets: "1" });
  });

  it("Booking first; Hostelworld comes next only for budget trips where we know the city id", () => {
    expect(stayLinks({ ...stay, budgetTravel: true, hostelworldCity: { id: 2796, name: "Florianópolis" } }).map((l) => l.id)).toEqual(["booking", "hostelworld", "airbnb"]);
    expect(stayLinks(stay).map((l) => l.id)).toEqual(["booking", "airbnb"]);
    expect(stayLinks({ ...stay, budgetTravel: true }).some((l) => l.id === "hostelworld")).toBe(false);
  });

  it("builds flight searches", () => {
    const flights = tripLinks({ mode: "flight", from: "GRU", to: "FLN", depart: "2027-01-22", back: "2027-01-25", adults: 2, kidAges: [5] });
    expect(flights[1]!.url).toBe("https://www.skyscanner.com.br/transporte/passagens-aereas/gru/fln/270122/270125/?adultsv2=2&cabinclass=economy&rtn=1&childrenv2=5");
    expect(decodeURIComponent(flights[0]!.url)).toContain("Flights to FLN from GRU on 2027-01-22 through 2027-01-25");
    expect(citySlug("Balneário Camboriú", "SC")).toBe("balneario-camboriu-sc");
  });
});

describe("monetization rules (03/12/2026)", () => {
  it("rooms follow the group: couple or family in one room, otherwise one per two adults", () => {
    expect(roomsFor(2)).toBe(1);
    expect(roomsFor(1)).toBe(1);
    expect(roomsFor(4)).toBe(2);
    expect(roomsFor(5)).toBe(3);
  });

  it("the lodging search asks for the rooms and a guest rating of 7+", () => {
    const b = new URL(stayLinks({ ...stay, rooms: 2 })[0]!.url).searchParams;
    expect(b.get("no_rooms")).toBe("2");
    expect(b.get("nflt")).toBe(`review_score=${MIN_REVIEW_SCORE * 10}`);
  });

  it("order never depends on the commission, max 2", () => {
    const plain = withPartners(stayLinks(stay));
    expect(plain.map((l) => l.id)).toEqual(["booking", "airbnb"]);
    AFFILIATES.airbnb = { wrap: (url) => `https://tp.example/r?u=${encodeURIComponent(url)}` };
    try {
      const mixed = withPartners(stayLinks(stay));
      expect(mixed.map((l) => l.id)).toEqual(["booking", "airbnb"]); // same order after a program approves
      expect(mixed[0]!.affiliate).toBeUndefined();
      expect(mixed[1]!.affiliate).toBe(true);
      expect(mixed[1]!.url.startsWith("https://tp.example/r?u=")).toBe(true);
    } finally {
      delete AFFILIATES.airbnb;
    }
  });

  it("hides who does not pay us, except Booking, Airbnb and Rentcars (28/12/2026)", () => {
    const plain = (ids: ProgramId[]) => withPartners(ids.map((id) => ({ id, label: id, url: "https://example.com/" }))).map((l) => l.id);
    for (const id of ["civitatis", "google-voos", "skyscanner", "clickbus", "buser", "hostelworld", "hoteis"] as const) expect(plain([id]), id).toEqual([]);
    for (const id of ["booking", "airbnb", "rentcars"] as const) expect(plain([id]), id).toEqual([id]);
    // The filter runs before the cut to 2: a hidden program never takes a place.
    const budget = stayLinks({ ...stay, budgetTravel: true, hostelworldCity: { id: 2796, name: "Florianópolis" } });
    expect(withPartners(budget).map((l) => l.id)).toEqual(["booking", "airbnb"]);
    expect(withPartners(tripLinks({ mode: "flight", from: "GRU", to: "FLN", depart: "2027-01-22", back: "2027-01-25", adults: 2, kidAges: [] }))).toEqual([]);
  });

  it("the Civitatis ticket button is hidden and comes back by itself once the program approves us", () => {
    const url = "https://www.civitatis.com/br/balneario-camboriu/";
    expect(ticketLink(url)).toBeNull();
    AFFILIATES.civitatis = { wrap: (u) => `${u}?aid=1` };
    try {
      expect(ticketLink(url)).toMatchObject({ id: "civitatis", affiliate: true, url: `${url}?aid=1` });
    } finally {
      delete AFFILIATES.civitatis;
    }
  });

  it("the engine never reads commissions: engine, affinity and recommend don't import booking or affiliates", () => {
    for (const f of ["src/prototype/engine.ts", "src/prototype/affinity.ts", "src/prototype/recommend.ts", "src/prototype/archetypes.ts"]) {
      if (!existsSync(f)) continue;
      expect(readFileSync(f, "utf8"), f).not.toMatch(/from "\.\/(booking|affiliates)"/);
    }
  });
});

describe("car rental at the arrival airport (04/12/2026)", () => {
  it("Rentcars then QEEQ, for the two airports we serve; nothing elsewhere", () => {
    expect(carLinks("FLN").map((l) => l.id)).toEqual(["rentcars", "qeeq"]);
    expect(carLinks("NVT").map((l) => l.id)).toEqual(["rentcars", "qeeq"]);
    expect(carLinks("GRU")).toEqual([]);
    expect(carLinks(undefined)).toEqual([]);
  });

  it("QEEQ becomes our tracked short link on both airports, Rentcars stays plain until Awin approves", () => {
    for (const iata of ["FLN", "NVT"]) {
      const [rentcars, qeeq] = withPartners(carLinks(iata));
      expect(rentcars!.affiliate).toBeUndefined();
      expect(rentcars!.url).toMatch(/^https:\/\/www\.rentcars\.com\/pt-br\//);
      expect(qeeq!.affiliate).toBe(true);
      expect(qeeq!.url).toMatch(/^https:\/\/qeeq\.tpm\.li\//);
    }
  });

  it("every destination's arrival airport has car pages (docs/checklist-nova-cidade.md, step 3)", () => {
    for (const id of DESTINATION_IDS) {
      const iata = DESTINATIONS[id].hubs.airport.iata;
      expect(carLinks(iata).length, `${id}: aeroporto ${iata} sem páginas de aluguel de carro`).toBe(2);
      expect(withPartners(carLinks(iata))[1]!.affiliate, `${id}: falta o link da QEEQ em PAGE_LINKS`).toBe(true);
    }
  });

  it("a partner page without a tracked link is hidden (never a broken or unmarked partner link)", () => {
    expect(withPartners([{ id: "qeeq", label: "QEEQ", url: "https://www.qeeq.com/outra-pagina" }])).toEqual([]);
    expect(Object.keys(PAGE_LINKS).every((u) => u.startsWith("https://"))).toBe(true);
    expect(TRAVELPAYOUTS_MARKER).toMatch(/^\d+$/);
  });
});

describe("eSIM for travelers from abroad (04/12/2026)", () => {
  it("Airalo then Saily, both as our tracked short links", () => {
    const links = withPartners(esimLinks());
    expect(links.map((l) => l.id)).toEqual(["airalo", "saily"]);
    expect(links.every((l) => l.affiliate)).toBe(true);
    expect(links[0]!.url).toMatch(/^https:\/\/airalo\.tpm\.li\//);
    expect(links[1]!.url).toMatch(/^https:\/\/saily\.tpm\.li\//);
  });
});

describe("flight button in Spanish", () => {
  it("says Google Vuelos and opens Google Flights in Spanish", () => {
    const [g] = tripLinks({ mode: "flight", from: "AEP", to: "NVT", depart: "2027-01-22", back: "2027-01-25", adults: 2, kidAges: [], lang: "es" });
    expect(g!.label).toBe("Google Vuelos");
    expect(g!.url).toContain("hl=es-419");
    expect(tripLinks({ mode: "flight", from: "GRU", to: "FLN", depart: "2027-01-22", back: "2027-01-25", adults: 2, kidAges: [] })[0]!.label).toBe("Google Voos");
  });
});

describe("car pickup city", () => {
  it("names the airport's city for who arrives by bus or car", () => {
    expect(carPickupCity("FLN")).toBe("Florianópolis");
    expect(carPickupCity("NVT")).toBe("Navegantes");
    expect(carPickupCity("GRU")).toBeNull();
  });
});

describe("Awin partners (12/12/2026)", () => {
  const bus = { mode: "bus" as const, fromCity: "Curitiba", fromUf: "PR", toCity: "Florianópolis", toUf: "SC", depart: "2026-12-24", back: "2026-12-31" };
  const awinTarget = (url: string) => {
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe("https://www.awin1.com/cread.php");
    expect(u.searchParams.get("awinaffid")).toBe(AWIN_PUBLISHER);
    return { mid: u.searchParams.get("awinmid"), ued: u.searchParams.get("ued")! };
  };

  const direct: BusPlan = { legs: [{ from: "curitiba-pr-todos", to: "florianopolis-sc-todos", leaves: "Curitiba", arrives: "Florianópolis", back: true }] };
  const twoTickets: BusPlan = {
    legs: [
      { from: "caraguatatuba-sp", to: "sao-paulo-sp-todos", leaves: "Caraguatatuba", arrives: "São Paulo", back: false },
      { from: "sao-paulo-sp-todos", to: "balneario-camboriu-sc", leaves: "São Paulo", arrives: "Balneário Camboriú", back: true },
    ],
  };

  it("a direct route: DeÔnibus as our Awin deep link; Buser waits hidden until it pays us", () => {
    const shown = withPartners(tripLinks({ ...bus, plan: direct }));
    expect(shown.map((l) => l.id)).toEqual(["deonibus"]);
    const [first] = shown;
    expect(first!.id).toBe("deonibus");
    expect(first!.affiliate).toBe(true);
    const { mid, ued } = awinTarget(first!.url);
    expect(mid).toBe("65292");
    expect(ued).toBe("https://deonibus.com/passagens-de-onibus/curitiba-pr-todos/florianopolis-sc-todos?departureDate=24%2F12%2F2026&returnDate=31%2F12%2F2026");
    expect(tripLinks({ ...bus, plan: direct })[1]!.id).toBe("buser");
  });

  it("no direct bus: one button per ticket, and no link at all without a checked plan (Caraguatatuba, 28/12/2026)", () => {
    const links = withPartners(tripLinks({ ...bus, fromCity: "Caraguatatuba", fromUf: "SP", toCity: "Balneário Camboriú", plan: twoTickets }));
    expect(links.map((l) => [l.id, l.route])).toEqual([["deonibus", "Caraguatatuba → São Paulo"], ["deonibus", "São Paulo → Balneário Camboriú"]]);
    expect(awinTarget(links[0]!.url).ued).toBe("https://deonibus.com/passagens-de-onibus/caraguatatuba-sp/sao-paulo-sp-todos?departureDate=24%2F12%2F2026");
    expect(awinTarget(links[1]!.url).ued).toContain("/sao-paulo-sp-todos/balneario-camboriu-sc?");
    expect(tripLinks({ ...bus, plan: undefined })).toEqual([]);
  });

  it("a ticket up to the big station nearby, or from the neighbor city, is not sold as the direct one", () => {
    expect(tripLinks({ ...bus, toCity: "Bombinhas", plan: direct }).map((l) => l.route)).toEqual(["Curitiba → Florianópolis"]);
    expect(tripLinks({ ...bus, plan: { start: "Curitiba", ...direct } }).map((l) => l.route)).toEqual(["Curitiba → Florianópolis"]);
  });

  it("the real data: Caraguatatuba reaches Balneário Camboriú with two tickets; every plan ends at the destination or its gateway", () => {
    const { plans } = DeonibusFile.parse(JSON.parse(readFileSync(DEONIBUS_FILE, "utf8")));
    const caragua = plans["3510500"]!["balneario-camboriu"]!;
    expect(caragua.legs.map((l) => l.arrives)).toEqual(["São Paulo", "Balneário Camboriú"]);
    for (const [id, byDest] of Object.entries(plans))
      for (const [dest, plan] of Object.entries(byDest)) {
        const ends = [cityBase({ name: DESTINATIONS[dest as DestinationId].name, region: "SC" }), ...(GATEWAYS[dest] ?? [])];
        expect(ends.some((e) => plan.legs.at(-1)!.to.startsWith(e)), `${id} ${dest}`).toBe(true);
        if (plan.legs.length === 2) expect(plan.legs[0]!.arrives).toBe(plan.legs[1]!.leaves);
      }
  });

  it("Melhor Seguro: Brasil, the trip's dates and one age per traveler (real ages for children)", () => {
    const [link] = withPartners(insuranceLinks({ depart: "2027-01-17", back: "2027-01-22", adults: 2, seniors: 1, kidAges: [8, 1] }));
    expect(link!.affiliate).toBe(true);
    const { mid, ued } = awinTarget(link!.url);
    expect(mid).toBe("120992");
    expect(ued).toBe("https://melhorseguro.com.br/search/2/2027-01-17/2027-01-22/30,30,60,8,1/false/ALL");
  });

  it("Quero Passagem stays off even approved (0,01% conversion)", () => {
    expect(Object.keys(AFFILIATES)).not.toContain("queropassagem");
  });
});
