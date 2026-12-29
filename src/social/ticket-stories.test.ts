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
    expect(all.find((s) => s.id === "fg-big-wheel")!.link).toBe("https://roteirosc.com.br/i/fg-big-wheel?de=story");
  });

  it("links the general art to the ticket list, and hides it when one of its sights loses the coupon", () => {
    expect(ticketStories(DAY).find((s) => s.id === "ingressos-bc")!.link).toBe("https://roteirosc.com.br/ig?via=story-ingressos-bc#ingressos");
    const without = validTickets(DAY).filter((t) => t.id !== "beto-carrero-world");
    expect(ticketStories(DAY, without).some((s) => s.id === "ingressos-bc")).toBe(false);
  });

  it("hides the art when the offer or the coupon is no longer valid", () => {
    expect(ticketStories("2027-03-01")).toEqual([]);
    const other = validTickets(DAY).map((t) => ({ ...t, offer: { ...t.offer, coupon: "OUTRO" } }));
    expect(ticketStories(DAY, other)).toEqual([]);
  });

  it("has every file, named by its content, and no leftovers", () => {
    for (const s of data) {
      for (const id of s.sights?.map((x) => x.id) ?? [s.id]) expect(TICKET_SIGHTS.some((t) => t.id === id), id).toBe(true);
      const hash = createHash("sha256").update(readFileSync(`public/stories/${s.art}`)).digest("hex").slice(0, 10);
      expect(s.art).toBe(`${s.id}-${hash}.jpg`);
      if (s.photo) {
        expect(s.photo.credit.length, s.id).toBeGreaterThan(3);
        expect(existsSync(`docs/marketing/stories/${s.photo.file}`)).toBe(true);
      }
    }
    expect(readdirSync("public/stories").sort()).toEqual(data.map((s) => s.art).sort());
  });

  it("never prints a percentage or a price", () => {
    for (const s of data) expect(`${s.title} ${s.tip}`).not.toMatch(/%|R\$/);
  });
});
