import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env: Record<string, unknown> = {};
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));

import { ticketClicks } from "@/admin/metrics";
import { testD1 } from "@/admin/test-d1";
import { readTicketClick, TICKET_CLICK_PRUNE } from "@/app/api/ingresso/click";
import { GET } from "./[id]/route";

const PERSON = { "user-agent": "Mozilla/5.0 (iPhone) Instagram 300.0", "cf-connecting-ip": "203.0.113.7" };
const open = (path: string, headers: Record<string, string> = PERSON) =>
  GET(new Request(`https://roteirosc.com.br/i/${path}`, { headers }), { params: Promise.resolve({ id: path.split("?")[0]! }) });
const PERIOD = { from: "2026-12-01", to: "2026-12-31" };

describe("/i/<sight>", () => {
  let db: ReturnType<typeof testD1>;
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-28T15:00:00Z"), toFake: ["Date"] });
    db = testD1();
    env.DB = db;
    delete env.BEACON_LIMIT;
  });
  afterEach(() => vi.useRealTimers());

  it("sends to the seller with our agency, uncached and unindexed, and counts by source", async () => {
    const r = await open("fg-big-wheel?de=story");
    expect(r.status).toBe(302);
    const to = new URL(r.headers.get("location")!).searchParams;
    expect([to.get("bookingAgency"), to.get("cupom")]).toEqual(["8017", "ROTEIROSC"]);
    expect(r.headers.get("x-robots-tag")).toContain("noindex");
    expect(r.headers.get("cache-control")).toBe("no-store");
    await open("fg-big-wheel?de=story");
    await open("fg-big-wheel?de=qualquer");
    expect(await ticketClicks(db, PERIOD)).toEqual([{ place: "fg-big-wheel", cliques: 3, bySource: { story: 2, ig: 1 } }]);
  });
  it("an unknown or expired sight goes to /ig, never to an arbitrary address", async () => {
    expect((await open("nao-existe")).headers.get("location")).toBe("/ig");
    vi.setSystemTime(new Date("2027-06-01T15:00:00Z"));
    expect((await open("fg-big-wheel")).headers.get("location")).toBe("/ig");
    expect(await ticketClicks(db, { from: "2026-01-01", to: "2027-12-31" })).toEqual([]);
  });
  it("robots, prefetch, our own tests and over the limit still redirect, without counting", async () => {
    const seller = (r: Response) => expect(r.headers.get("location")).toContain("parksnet.com.br");
    seller(await open("fg-big-wheel", { "user-agent": "facebookexternalhit/1.1" }));
    seller(await open("fg-big-wheel", { ...PERSON, "sec-purpose": "prefetch" }));
    seller(await open("fg-big-wheel?interno=1"));
    env.BEACON_LIMIT = { limit: async () => ({ success: false }) };
    seller(await open("fg-big-wheel"));
    expect(await ticketClicks(db, PERIOD)).toEqual([]);
  });
  it("a database error never holds the person back", async () => {
    env.DB = { prepare: () => { throw new Error("no such table"); } };
    expect((await open("fg-big-wheel")).status).toBe(302);
  });
  it("prune keeps 13 months", async () => {
    vi.useRealTimers();
    db.sql.exec("INSERT INTO ticket_clicks VALUES ('2020-01-01', 'fg-big-wheel', 'parksnet', 'ig', 1), (date('now'), 'fg-big-wheel', 'parksnet', 'ig', 1)");
    await db.prepare(TICKET_CLICK_PRUNE).bind().run();
    expect((await ticketClicks(db, { from: "2019-01-01", to: "2099-01-01" }))[0]!.cliques).toBe(1);
  });
});

describe("the beacon of the buttons", () => {
  const h = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
  const ok = { place: "fg-big-wheel", seller: "parksnet", source: "guia" };
  it("accepts only our sights, their sellers and known sources, from this site", () => {
    expect(readTicketClick(ok, h, "roteirosc.com.br")).toEqual(ok);
    for (const bad of [{ ...ok, place: "x" }, { ...ok, seller: "toString" }, { ...ok, seller: "outra" }, { ...ok, source: "x" }, null, "x"]) expect(readTicketClick(bad, h, "roteirosc.com.br")).toBeNull();
    expect(readTicketClick(ok, new Headers({ origin: "https://outro.com" }), "roteirosc.com.br")).toBeNull();
  });
});
