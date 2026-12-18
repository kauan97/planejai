import { describe, expect, it, vi } from "vitest";

describe("engine in the browser, with only the trip's destination loaded", () => {
  it("builds versions, the budget check across destinations and the itinerary", async () => {
    // Fresh module instances: the test setup loaded every destination into the shared registry.
    vi.resetModules();
    const { register, isLoaded } = await import("./registry");
    const engine = await import("./engine");
    const { DEFAULTS } = await import("./query");
    const raw = (await import("./runtime/urubici.json")).default;
    register("urubici", raw as unknown as Parameters<typeof register>[1]);
    expect(isLoaded("florianopolis")).toBe(false);
    // Only the origin's state shard, as the browser loads it (load-client.ts).
    const { readFileSync } = await import("node:fs");
    const { RUNTIME_ORIGINS } = await import("./runtime/manifest");
    const origins = await import("./origins");
    origins.registerOriginShard("35", JSON.parse(readFileSync(`public${RUNTIME_ORIGINS.shards["35"]}`, "utf8")) as Parameters<typeof origins.registerOriginShard>[1]);
    expect(origins.isShardLoaded("42")).toBe(false);

    const t = { ...DEFAULTS, destino: "urubici" as const, de: "3550308", dias: 7, orcamento: 1000 };
    const versions = engine.buildVersions(t);
    const plan = engine.budgetPlan(t, versions);
    expect(plan?.level).toBe("over");
    expect(plan?.exits.length).toBeGreaterThan(0);
    expect(engine.buildItinerary(t, versions[0]!, { today: "2026-11-09" }).days.length).toBe(7);
    expect(engine.arrivalFor({ ...DEFAULTS, destino: "florianopolis" }, false).km).toBeGreaterThan(0);
  });
});

describe("load-client: Spanish texts only on Spanish pages (stage E2)", () => {
  const fakeFetch = (urls: string[]) =>
    (async (url: string) => {
      urls.push(url);
      const { readFileSync } = await import("node:fs");
      return new Response(readFileSync(`public${url}`, "utf8"));
    }) as unknown as typeof fetch;

  it("a Portuguese page downloads the data only; a Spanish page also gets es.json", async () => {
    vi.resetModules();
    const { loadDestinationClient } = await import("./load-client");
    const { RUNTIME_ASSETS, RUNTIME_SPANISH } = await import("./runtime/manifest");
    const urls: string[] = [];
    const pt = await loadDestinationClient("garopaba", fakeFetch(urls), false);
    expect(urls).toEqual([RUNTIME_ASSETS.garopaba]);
    expect(pt.es).toBeNull();
    const es = await loadDestinationClient("garopaba", fakeFetch(urls), true);
    expect(urls).toEqual([RUNTIME_ASSETS.garopaba, RUNTIME_SPANISH.garopaba]);
    expect(Object.keys(es.es!.drafts).length).toBeGreaterThan(50);
  });

  it("a failed Spanish download never breaks the itinerary: the rule reasons remain", async () => {
    vi.resetModules();
    const { loadDestinationClient } = await import("./load-client");
    const failing = (async (url: string) => (url.includes("-es-") ? new Response("", { status: 404 }) : fakeFetch([])(url))) as unknown as typeof fetch;
    const data = await loadDestinationClient("garopaba", failing, true);
    expect(data.es).toBeNull();
  });
});
