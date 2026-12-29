import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TicketOffer } from "@/prototype/tickets";
import { validTickets } from "@/prototype/ticket-list";
import { HomeTickets, TicketJump } from "./HomeTickets";

const offer = (o: Partial<TicketOffer> = {}): TicketOffer => ({ seller: "parksnet", label: "Parksnet", url: "https://parksnet.com.br/x?bookingAgency=8017", coupon: "ROTEIROSC", couponUntil: "2027-01-27", until: "2027-01-27", ...o });
const html = (offers: TicketOffer[]) => renderToStaticMarkup(<HomeTickets area="Balneário Camboriú" tickets={offers.map((o, i) => ({ id: `t${i}`, name: `Atração ${i}`, offer: o }))} />);

describe("tickets on the home", () => {
  afterEach(() => vi.useRealTimers());

  it("links straight to the seller with our agency, marked as a partner link, with no price or percentage", () => {
    vi.useFakeTimers({ now: new Date("2026-12-28T15:00:00Z"), toFake: ["Date"] });
    const real = validTickets();
    expect(real.length).toBeGreaterThan(0);
    const out = html(real.map((t) => t.offer));
    const links = out.match(/<a [^>]+>/g)!;
    expect(links).toHaveLength(real.length);
    for (const a of links) {
      expect(a).toMatch(/link\.parksnet\.com\.br\/roteirosc\/[^"]+bookingAgency=8017/);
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
    expect(mixed).not.toContain("Copie o cupom");
  });
  it("a ticket outside the block's city says where it is", () => {
    expect(renderToStaticMarkup(<HomeTickets area="Balneário Camboriú" tickets={[{ id: "a", name: "Beto Carrero World", city: "Penha", offer: offer() }]} />)).toContain("em Penha");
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
    const jump = (offers: TicketOffer[]) => renderToStaticMarkup(<TicketJump area="Balneário Camboriú" tickets={offers.map((o, i) => ({ id: `t${i}`, name: "x", offer: o }))} />);
    expect(jump([offer()])).toContain('href="#ingressos"');
    expect(jump([offer()])).toContain("Tem cupom?");
    expect(jump([offer({ coupon: null, couponUntil: null })])).not.toMatch(/cupom/i);
    expect(jump([])).toBe("");
  });
});
