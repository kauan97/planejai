import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { loadDestinationClient } from "./load-client";
import { RUNTIME_ASSETS } from "./runtime/manifest";

describe("loadDestinationClient", () => {
  it("returns data already registered without any request", async () => {
    const fetcher = vi.fn();
    // The test setup loads every destination through the server loader.
    const data = await loadDestinationClient("urubici", fetcher as unknown as typeof fetch);
    expect(data.destination.id).toBe("urubici");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("asks for the hashed asset of the manifest", () => {
    expect(RUNTIME_ASSETS.florianopolis).toMatch(/^\/dados\/florianopolis-[0-9a-f]{10}\.json$/);
    expect(readFileSync(`public${RUNTIME_ASSETS.florianopolis}`, "utf8").length).toBeGreaterThan(1000);
  });
});
