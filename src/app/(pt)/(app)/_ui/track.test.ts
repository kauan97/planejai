import { afterEach, describe, expect, it, vi } from "vitest";
import { GUIDE_ORIGIN_KEY, INTERNAL_KEY, isInternal, markStart, reportPlace, secondsSinceForm, track, trackItinerary, VISITOR_KEY, visitorId } from "./track";

function fakeBrowser(internal: boolean) {
  const store = new Map<string, string>(internal ? [[INTERNAL_KEY, "1"]] : []);
  const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal("window", {});
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("sessionStorage", storage);
  vi.stubGlobal("navigator", { sendBeacon });
  return sendBeacon;
}

describe("internal devices (?interno=1)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("a marked device sends nothing", () => {
    const beacon = fakeBrowser(true);
    expect(isInternal()).toBe(true);
    track("roteiro", "florianopolis", "a");
    reportPlace("florianopolis", "x", "closed");
    expect(beacon).not.toHaveBeenCalled();
  });

  it("any other device still counts", () => {
    const beacon = fakeBrowser(false);
    expect(isInternal()).toBe(false);
    track("roteiro", "florianopolis", "b");
    reportPlace("florianopolis", "y", "closed");
    expect(beacon).toHaveBeenCalledTimes(2);
  });

  it("without a browser it is never internal", () => {
    expect(isInternal()).toBe(false);
  });
});

describe("the visitor code (unique people in the admin)", () => {
  afterEach(() => vi.unstubAllGlobals());
  const DAY = 86_400_000;

  it("is kept in localStorage and replaced after 30 days", () => {
    fakeBrowser(false);
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    const a = visitorId(t0);
    expect(a).toMatch(/^[a-z0-9]{12}$/);
    expect(visitorId(t0 + 29 * DAY)).toBe(a);
    const b = visitorId(t0 + 30 * DAY);
    expect(b).not.toBe(a);
    expect(JSON.parse(localStorage.getItem(VISITOR_KEY)!)).toEqual({ id: b, since: t0 + 30 * DAY });
  });
  it("a tampered or future-dated code is replaced; blocked storage gives null", () => {
    fakeBrowser(false);
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ id: "NOT-VALID", since: 0 }));
    expect(visitorId(1000)).toMatch(/^[a-z0-9]{12}$/);
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ id: "abcdef123456", since: 5000 }));
    expect(visitorId(1000)).not.toBe("abcdef123456");
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("blocked"); }, setItem: () => {} });
    expect(visitorId()).toBeNull();
  });
  it("rides on the form start, the steps after it and the itinerary, never on the other events", async () => {
    const beacon = fakeBrowser(false);
    vi.stubGlobal("crypto", globalThis.crypto);
    trackItinerary({ destino: "florianopolis", dias: 4, versao: 1, places: ["jurere"] });
    track("pdf", "florianopolis", "x");
    track("dica", "florianopolis", "y");
    const bodies = await Promise.all((beacon.mock.calls as unknown as [string, Blob][]).map(([, b]) => b.text()));
    const [roteiro, pdf, dica] = bodies.map((b) => JSON.parse(b) as Record<string, unknown>);
    expect(roteiro).toMatchObject({ e: "roteiro", v: expect.stringMatching(/^[a-z0-9]{12}$/) });
    // Funnel per person (23/12/2026): the PDF is a step, a tip is not.
    expect(pdf).toMatchObject({ e: "pdf", v: roteiro!.v });
    expect(dica).not.toHaveProperty("v");
    // No form in this tab (a shared link): no seconds.
    expect(pdf).not.toHaveProperty("s");
    track("inicio", "florianopolis", "form");
    const start = JSON.parse(await ((beacon.mock.calls as unknown as [string, Blob][]).at(-1)![1]).text()) as Record<string, unknown>;
    // The form start carries the same code (reach per person).
    expect(start).toMatchObject({ e: "inicio", v: roteiro!.v });
  });
  it("each step after the form says how many seconds since it was opened", async () => {
    const beacon = fakeBrowser(false);
    vi.stubGlobal("crypto", globalThis.crypto);
    const t0 = 1_766_000_000_000;
    vi.spyOn(Date, "now").mockReturnValue(t0);
    markStart();
    expect(secondsSinceForm(t0 + 42_400)).toBe(42);
    expect(secondsSinceForm(t0 + 7 * 3600_000)).toBeNull();
    vi.spyOn(Date, "now").mockReturnValue(t0 + 95_000);
    track("quiz", "florianopolis", "quiz:2", "pergunta-2");
    const body = JSON.parse(await ((beacon.mock.calls as unknown as [string, Blob][]).at(-1)![1]).text()) as Record<string, unknown>;
    expect(body).toMatchObject({ e: "quiz", d: "pergunta-2", v: expect.stringMatching(/^[a-z0-9]{12}$/), s: 95 });
    vi.restoreAllMocks();
  });
});

describe("the guide read before an itinerary", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("goes with the itinerary beacon, and only with it", async () => {
    const beacon = fakeBrowser(false);
    vi.stubGlobal("crypto", globalThis.crypto);
    sessionStorage.setItem(GUIDE_ORIGIN_KEY, "/destinos/bombinhas/praias");
    trackItinerary({ destino: "bombinhas", dias: 3, versao: 1, places: [] });
    track("pdf", "bombinhas", "y");
    const [roteiro, pdf] = await Promise.all((beacon.mock.calls as unknown as [string, Blob][]).map(async ([, b]) => JSON.parse(await b.text()) as Record<string, unknown>));
    expect(roteiro).toMatchObject({ e: "roteiro", g: "/destinos/bombinhas/praias" });
    expect(pdf).not.toHaveProperty("g");
  });
});

describe("the pass from the Instagram browser to Chrome", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const VISITOR = "abcdef123456";
  const TRIP = "trip12345678";
  const NOW = Date.now();
  const pass = (since: number, trip = TRIP) => `?destino=bombinhas&passe=${VISITOR}.${since.toString(36)}.${trip}`;
  const load = async () => {
    vi.resetModules();
    return import("./track");
  };
  const facts = { destino: "bombinhas", dias: 4, versao: 1, places: ["bombas"] };

  it("carries this device's code, its original date and the itinerary on screen", async () => {
    fakeBrowser(false);
    const t = await load();
    expect(t.makePass()).toBeNull(); // no itinerary yet
    t.trackItinerary(facts);
    const saved = JSON.parse(localStorage.getItem(VISITOR_KEY)!) as { id: string; since: number };
    expect(t.makePass()).toBe(`${saved.id}.${saved.since.toString(36)}.${t.currentTripId()}`);
  });

  it("in Chrome: same person and itinerary, not counted twice; the PDF goes to that itinerary", async () => {
    const beacon = fakeBrowser(false);
    const t = await load();
    const since = NOW - 5 * 86_400_000;
    expect(t.takePass(pass(since))).toBe(true);
    expect(t.arrivedWithPass()).toBe(true);
    expect(JSON.parse(localStorage.getItem(VISITOR_KEY)!)).toEqual({ id: VISITOR, since });
    t.trackItinerary(facts);
    t.trackItinerary(facts);
    expect(beacon).not.toHaveBeenCalled();
    expect(t.currentTripId()).toBe(TRIP);
    t.track("pdf", "bombinhas");
    const body = JSON.parse(await (beacon.mock.calls as unknown as [string, Blob][])[0]![1].text()) as Record<string, unknown>;
    expect(body).toMatchObject({ e: "pdf", rid: TRIP, v: VISITOR });
    // Another itinerary built there is a new one.
    t.trackItinerary({ ...facts, dias: 5 });
    expect(beacon).toHaveBeenCalledTimes(2);
    expect(t.currentTripId()).not.toBe(TRIP);
    // Closed or used: the PDF offer does not come back, and the person stays the same.
    t.consumePass();
    expect(t.arrivedWithPass()).toBe(false);
    expect(JSON.parse(localStorage.getItem(VISITOR_KEY)!)).toEqual({ id: VISITOR, since });
  });

  it("a malformed, expired or future-dated pass changes nothing", async () => {
    fakeBrowser(false);
    const t = await load();
    for (const bad of ["?destino=bombinhas", pass(NOW - 31 * 86_400_000), pass(NOW + 86_400_000), pass(NOW, "x'; DROP"), "?passe=a.b.c"]) expect(t.takePass(bad)).toBe(false);
    expect(t.arrivedWithPass()).toBe(false);
    expect(localStorage.getItem(VISITOR_KEY)).toBeNull();
  });

  it("an internal device never makes a pass", async () => {
    fakeBrowser(true);
    const t = await load();
    t.trackItinerary(facts);
    expect(t.makePass()).toBeNull();
  });
});
