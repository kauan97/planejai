import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { citySlug, MIN_REVIEW_SCORE, roomsFor, stayLinks, tripLinks, withPartners } from "./booking";
import { AFFILIATES } from "./affiliates";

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

  it("Booking first; Hostelworld takes the second place only for budget trips where we know the city id", () => {
    expect(stayLinks({ ...stay, budgetTravel: true, hostelworldCity: { id: 2796, name: "Florianópolis" } }).map((l) => l.id)).toEqual(["booking", "hostelworld"]);
    expect(stayLinks(stay).map((l) => l.id)).toEqual(["booking", "airbnb"]);
    expect(stayLinks({ ...stay, budgetTravel: true }).some((l) => l.id === "hostelworld")).toBe(false);
  });

  it("builds flight and bus searches", () => {
    const flights = tripLinks({ mode: "flight", from: "GRU", to: "FLN", depart: "2027-01-22", back: "2027-01-25", adults: 2, kidAges: [5] });
    expect(flights[1]!.url).toBe("https://www.skyscanner.com.br/transporte/passagens-aereas/gru/fln/270122/270125/?adultsv2=2&cabinclass=economy&rtn=1&childrenv2=5");
    expect(decodeURIComponent(flights[0]!.url)).toContain("Flights to FLN from GRU on 2027-01-22 through 2027-01-25");
    const bus = tripLinks({ mode: "bus", fromCity: "São José dos Pinhais", fromUf: "PR", toCity: "Florianópolis", toUf: "SC", depart: "2027-01-22", back: "2027-01-25" });
    expect(bus[0]!.url).toBe("https://www.clickbus.com.br/onibus/sao-jose-dos-pinhais-pr/florianopolis-sc?departureDate=2027-01-22");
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

  it("same buttons with or without a partner: order never depends on the commission, max 2", () => {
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

  it("the engine never reads commissions: engine, affinity and recommend don't import booking or affiliates", () => {
    for (const f of ["src/prototype/engine.ts", "src/prototype/affinity.ts", "src/prototype/recommend.ts", "src/prototype/archetypes.ts"]) {
      if (!existsSync(f)) continue;
      expect(readFileSync(f, "utf8"), f).not.toMatch(/from "\.\/(booking|affiliates)"/);
    }
  });
});
