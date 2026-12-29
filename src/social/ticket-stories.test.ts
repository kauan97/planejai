import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TICKET_SIGHTS, validTickets } from "@/prototype/ticket-list";
import data from "./ticket-stories.json";
import { ticketStories } from "./ticket-stories";

const DAY = "2026-12-28";

describe("ticket stories", () => {
  it("offers one art per sight with a counted link", () => {
    const all = ticketStories(DAY);
    expect(all.map((s) => s.id)).toEqual(data.map((s) => s.id));
    expect(all[0]!.link).toBe("https://roteirosc.com.br/i/fg-big-wheel?de=story");
  });

  it("hides the art when the offer or the coupon is no longer valid", () => {
    expect(ticketStories("2027-03-01")).toEqual([]);
    const other = validTickets(DAY).map((t) => ({ ...t, offer: { ...t.offer, coupon: "OUTRO" } }));
    expect(ticketStories(DAY, other)).toEqual([]);
  });

  it("has every file, named by its content, and no leftovers", () => {
    for (const s of data) {
      expect(TICKET_SIGHTS.some((t) => t.id === s.id), s.id).toBe(true);
      const hash = createHash("sha256").update(readFileSync(`public/stories/${s.art}`)).digest("hex").slice(0, 10);
      expect(s.art).toBe(`${s.id}-${hash}.jpg`);
      if (s.photo) {
        expect(s.photo.credit.length, s.id).toBeGreaterThan(3);
        expect(existsSync(`docs/marketing/stories/${s.photo.file}`)).toBe(true);
      }
    }
    expect(readdirSync("public/stories").sort()).toEqual(data.map((s) => s.art).sort());
  });

  it("prints a price only from a dated reading, never in the title or the tip", () => {
    for (const s of data) expect(`${s.title} ${s.tip}`).not.toMatch(/%|R\$/);
    for (const { id, price } of data) {
      if (!price) continue;
      expect(price.withCoupon, id).toBeLessThan(price.full);
      expect(price.checkedAt, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(price.terms.length, id).toBeGreaterThan(10);
    }
  });
});
