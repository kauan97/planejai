import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ticketPhoto } from "@/prototype/ticket-photos";
import type { TicketOffer } from "@/prototype/tickets";
import { ticketsByCity, validTickets } from "@/prototype/ticket-list";
import { HomeTickets, TicketJump } from "./HomeTickets";

const offer = (o: Partial<TicketOffer> = {}): TicketOffer => ({ seller: "parksnet", label: "Parksnet", url: "https://parksnet.com.br/x?bookingAgency=8017", coupon: "ROTEIROSC", couponUntil: "2027-01-27", until: "2027-01-27", ...o });
const html = (offers: TicketOffer[]) => renderToStaticMarkup(<HomeTickets cities={offers.length ? [{ city: "Balneário Camboriú", tickets: offers.map((o, i) => ({ id: `t${i}`, name: `Atração ${i}`, offer: o })) }] : []} />);

describe("tickets on the home", () => {
  afterEach(() => vi.useRealTimers());

  it("links straight to the seller with our agency, marked as a partner link, with no price or percentage", () => {
    vi.useFakeTimers({ now: new Date("2026-12-28T15:00:00Z"), toFake: ["Date"] });
    const real = validTickets();
    expect(real.length).toBeGreaterThan(0);
    const out = renderToStaticMarkup(<HomeTickets cities={ticketsByCity(real).map((c) => ({ city: c.city, tickets: c.tickets.map((t) => ({ ...t, image: ticketPhoto(t.id)?.src })) }))} />);
    const links = out.match(/<a [^>]+>/g)!;
    // Every ticket in its city's tab, plus the featured one above the tabs.
    expect(links).toHaveLength(real.length + 1);
    for (const a of links) {
      expect(a).toMatch(/link\.parksnet\.com\.br\/roteirosc\/[^"]+bookingAgency=8017&amp;cupom=ROTEIROSC"/);
      expect(a).toContain('rel="sponsored nofollow noopener"');
    }
    expect(out).toContain("★ Links de parceiro");
    expect(out).not.toMatch(/publicidade/i);
    expect(out).toContain("data-nosnippet");
    expect(out).not.toMatch(/R\$|\d\s?%/);
  });
  it("one code for all is said once; different codes go on each ticket", () => {
    expect(html([offer(), offer()]).match(/ROTEIROSC/g)).toHaveLength(1);
    const mixed = html([offer(), offer({ coupon: null, couponUntil: null })]);
    expect(mixed).toContain("cupom ROTEIROSC");
    expect(mixed).not.toContain("O cupom já vai no link");
  });
  it("one tab per city, the first selected, its panel the only one open, the coupon outside the panels", () => {
    const out = renderToStaticMarkup(<HomeTickets cities={["Balneário Camboriú", "Pomerode"].map((city) => ({ city, tickets: [{ id: city, name: city, offer: offer(), image: "/x.webp" }] }))} />);
    expect(out).toContain("Ingressos em Santa Catarina");
    expect([...out.matchAll(/role="tab"[^>]*aria-selected="(true|false)"[^>]*>([^<]+)/g)].map((m) => [m[2], m[1]])).toEqual([["Balneário Camboriú", "true"], ["Pomerode", "false"]]);
    expect([...out.matchAll(/<div id="ingressos-cidade-\d"([^>]*)>/g)].map((m) => m[1]!.includes("hidden"))).toEqual([false, true]);
    expect(out.indexOf("ROTEIROSC")).toBeLessThan(out.indexOf('role="tablist"'));
    expect(out.match(/<img [^>]*width="560" height="420"[^>]*loading="lazy"/g)).toHaveLength(2);
  });
  it("Beto Carrero World shows above the tabs, outside the closed Penha panel, and leaves with its offer", () => {
    const cities = (until: string) => [
      { city: "Balneário Camboriú", tickets: [{ id: "fg-big-wheel", name: "Roda", offer: offer() }] },
      { city: "Pomerode", tickets: [{ id: "zoo", name: "Zoo", offer: offer() }] },
      ...(until ? [{ city: "Penha", tickets: [{ id: "beto-carrero-world", name: "Beto Carrero World", offer: offer() }] }] : []),
    ];
    const out = renderToStaticMarkup(<HomeTickets cities={cities("x")} />);
    expect(out.indexOf("Beto Carrero World")).toBeLessThan(out.indexOf('role="tablist"'));
    expect(out).toContain("Em Penha, perto de Balneário Camboriú");
    expect(renderToStaticMarkup(<HomeTickets cities={cities("")} />)).not.toContain("Beto Carrero");
  });
  it("a single city needs no tabs and names the block", () => {
    expect(html([offer()])).not.toContain('role="tab');
    expect(html([offer()])).toContain("Ingressos em Balneário Camboriú");
  });
  it("without a coupon nothing mentions one, and without tickets there is no section", () => {
    expect(html([offer({ coupon: null, couponUntil: null })])).not.toMatch(/cupom/i);
    expect(html([])).toBe("");
  });
  it("the seller is named once when it is the same for all", () => {
    expect(html([offer(), offer()]).match(/Parksnet/g)).toHaveLength(1);
    expect(html([offer(), offer({ label: "Outra" })])).toContain("Outra");
  });
  it("the hero line leads to the block, mentions the coupon only when there is one, and disappears without tickets", () => {
    const jump = (offers: TicketOffer[]) => renderToStaticMarkup(<TicketJump cities={[{ city: "Balneário Camboriú", tickets: offers.map((o, i) => ({ id: `t${i}`, name: "x", offer: o })) }]} />);
    expect(jump([offer()])).toContain('href="#ingressos"');
    expect(jump([offer()])).toContain("Tem cupom?");
    expect(jump([offer({ coupon: null, couponUntil: null })])).not.toMatch(/cupom/i);
    expect(jump([])).toBe("");
  });
});
