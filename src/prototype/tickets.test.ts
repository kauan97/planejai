import { describe, expect, it } from "vitest";
import { placeTicket, ticketDay, ticketOffer, type TicketSeller } from "./tickets";
import { TICKET_SIGHTS, validTickets } from "./ticket-list";
import { destinationData } from "./registry";
import { loadDestination } from "./data";

const URL_ = "https://parksnet.com.br/santa-catarina/roda-fg";
const seller = (o: Partial<TicketSeller> = {}): TicketSeller => ({ seller: "parksnet", url: URL_, checkedAt: "2026-12-01", ...o });

describe("ticket offers", () => {
  it("needs a price check of the last 30 days", () => {
    expect(ticketOffer([seller({ checkedAt: null })], "2026-12-28")).toBeNull();
    expect(ticketOffer([seller()], "2026-12-31")).toMatchObject({ seller: "parksnet", until: "2026-12-31", coupon: null });
    expect(ticketOffer([seller()], "2027-01-01")).toBeNull();
  });
  it("carries our agency in the link and skips a seller without a program", () => {
    expect(ticketOffer([seller()], "2026-12-10")!.url).toBe("https://link.parksnet.com.br/roteirosc/santa-catarina/roda-fg?bookingAgency=8017");
    expect(ticketOffer([seller({ seller: "civitatis", url: "https://www.civitatis.com/br/x/" }), seller()], "2026-12-10")!.seller).toBe("parksnet");
  });
  it("the coupon leaves by its own validity or 30 days after the test, the ticket stays", () => {
    const c = { code: "ROTEIROSC", testedAt: "2026-12-01", validUntil: "2026-12-15" };
    expect(ticketOffer([seller({ coupon: c })], "2026-12-15")).toMatchObject({ coupon: "ROTEIROSC", couponUntil: "2026-12-15" });
    expect(ticketOffer([seller({ coupon: c })], "2026-12-16")).toMatchObject({ coupon: null, couponUntil: null });
    const open = seller({ checkedAt: "2026-12-20", coupon: { ...c, validUntil: null } });
    expect(ticketOffer([open], "2027-01-01")!.coupon).toBeNull();
  });
  it("a broken tag is no ticket, and the day is Santa Catarina's", () => {
    expect(placeTicket({ "roteirosc:tickets": "{" }, "2026-12-10")).toBeNull();
    expect(placeTicket({}, "2026-12-10")).toBeNull();
    expect(ticketDay(new Date("2026-12-29T02:00:00Z"))).toBe("2026-12-28");
  });
});

describe("the ticketed sights", () => {
  it("every place with a ticket in the runtime is in the list the counter accepts", async () => {
    await loadDestination("balneario-camboriu");
    const ids = new Set(TICKET_SIGHTS.map((t) => t.id));
    const tagged = Object.values(destinationData("balneario-camboriu").places).flat().filter((p) => p.tags["roteirosc:tickets"]);
    expect(tagged.length).toBeGreaterThan(5);
    expect(tagged.map((p) => p.id).filter((id) => !ids.has(id))).toEqual([]);
  });
  it("lists only what is valid on the day", () => {
    expect(validTickets("2026-12-28").map((t) => t.id).sort()).toEqual(["barco-pirata-de-balneario-camboriu", "beto-carrero-world", "classic-car-show", "complexo-turistico-cristo-luz", "fg-big-wheel", "oceanic-aquarium", "parque-aventura-jurassica", "parque-unipraias", "zoo-balneario-camboriu"]);
    expect(validTickets("2027-06-01")).toEqual([]);
  });
});
