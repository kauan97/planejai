import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { guideTicket, placeTicket, ticketDay, ticketOffer, type TicketSeller } from "./tickets";
import { TICKET_SIGHTS, ticketsByCity, validTickets } from "./ticket-list";
import { ticketPhoto } from "./ticket-photos";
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
    expect(ticketOffer([seller({ coupon: c })], "2026-12-15")).toMatchObject({ coupon: "ROTEIROSC", couponUntil: "2026-12-15", url: expect.stringMatching(/\?bookingAgency=8017&cupom=ROTEIROSC$/) });
    expect(ticketOffer([seller({ coupon: c })], "2026-12-16")).toMatchObject({ coupon: null, couponUntil: null, url: expect.stringMatching(/\?bookingAgency=8017$/) });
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
  it.each([["balneario-camboriu", 11], ["blumenau", 2]] as const)("every place with a ticket in the runtime of %s is in the list the counter accepts", async (dest, n) => {
    await loadDestination(dest);
    const ids = new Set(TICKET_SIGHTS.map((t) => t.id));
    const tagged = Object.values(destinationData(dest).places).flat().filter((p) => p.tags["roteirosc:tickets"]);
    expect(tagged.length).toBe(n);
    expect(tagged.map((p) => p.id).filter((id) => !ids.has(id))).toEqual([]);
  });
  it("lists only what is valid on the day, by city, Balneário Camboriú first", () => {
    expect(ticketsByCity(validTickets("2026-12-29")).map((c) => [c.city, c.tickets.map((t) => t.id).sort()])).toEqual([
      ["Balneário Camboriú", ["barco-pirata-de-balneario-camboriu", "classic-car-show", "complexo-turistico-cristo-luz", "fg-big-wheel", "oceanic-aquarium", "parque-aventura-jurassica", "parque-unipraias", "zoo-balneario-camboriu"]],
      ["Pomerode", ["alles-park", "bioparque-zoo-pomerode", "cervejaria-pomerania", "tour-nugali", "vila-encantada"]],
      ["Penha", ["beto-carrero-world", "terra-atlantica"]],
      ["Itapema", ["roda-gigante-itapema"]],
      ["Itajaí", ["parque-aquatico-zacarias"]],
    ]);
    expect(validTickets("2027-06-01")).toEqual([]);
  });
  it("every link is ours, with the coupon applied: our prefix, our agency, our code (tech lead, 29 and 31/12/2026)", () => {
    const all = validTickets("2026-12-29");
    for (const t of all) expect(t.offer.url).toMatch(/^https:\/\/link\.parksnet\.com\.br\/roteirosc\/santa-catarina\/[a-z0-9-]+\?bookingAgency=8017&cupom=ROTEIROSC$/);
    expect(new Set(all.map((t) => t.offer.url)).size).toBe(all.length);
  });
  it("every sight has a card image on disk", () => {
    for (const t of validTickets("2026-12-29")) expect(existsSync(`public${ticketPhoto(t.id)?.src}`), t.id).toBe(true);
  });
  it("the guides of a new city wait for Search Console; the itinerary does not", async () => {
    await loadDestination("blumenau");
    const zoo = Object.values(destinationData("blumenau").places).flat().find((p) => p.id === "bioparque-zoo-pomerode")!;
    expect(placeTicket(zoo.tags, "2026-12-29")).not.toBeNull();
    expect(guideTicket("blumenau", zoo.tags, "2026-12-29")).toBeNull();
    expect(guideTicket("balneario-camboriu", zoo.tags, "2026-12-29")).not.toBeNull();
  });
});
