import { describe, expect, it } from "vitest";
import { citySlug, stayLinks, tripLinks } from "./booking";

const stay = { place: "Lagoa da Conceição, Florianópolis", city: "Florianópolis", uf: "SC", checkin: "2027-01-22", checkout: "2027-01-25", adults: 2, kidAges: [5, 1, 14], pets: true };

describe("Reservar: search links already filled in", () => {
  it("fills Booking with each child's age, and Airbnb with children, infants and pets", () => {
    const [booking, hoteis, airbnb] = stayLinks(stay);
    const b = new URL(booking!.url).searchParams;
    expect(b.getAll("age")).toEqual(["5", "1", "14"]);
    expect(b.get("group_children")).toBe("3");
    expect(new URL(hoteis!.url).searchParams.get("children")).toBe("1_5,1_1,1_14");
    const a = new URL(airbnb!.url);
    expect(a.pathname).toBe("/s/Florian%C3%B3polis--SC/homes");
    expect(Object.fromEntries(a.searchParams)).toMatchObject({ adults: "3", children: "1", infants: "1", pets: "1" });
  });

  it("offers Hostelworld first only for budget trips where we know the city id", () => {
    expect(stayLinks({ ...stay, budgetTravel: true, hostelworldCity: { id: 2796, name: "Florianópolis" } })[0]!.id).toBe("hostelworld");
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
