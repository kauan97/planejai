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
