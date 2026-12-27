import { beforeEach, describe, expect, it, vi } from "vitest";

const env: Record<string, unknown> = {};
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env }) }));

import { JOURNEY_CEILING, resetCeiling } from "./ceiling";
import { POST } from "./route";

const batch = vi.fn(async (_: unknown[]) => []);
let written = 0;
const stmt = { bind: () => stmt, run: async () => ({}), first: async () => ({ n: written }) };
const send = (events: number) =>
  POST(
    new Request("https://roteirosc.com.br/api/jornada", {
      method: "POST",
      headers: { origin: "https://roteirosc.com.br", "cf-connecting-ip": "203.0.113.7" },
      body: JSON.stringify({ v: "visitor12345", tab: "tabtabtab123", ev: Array.from({ length: events }, (_, n) => ({ k: "clique", i: `e${100 + n}`, p: "/planejar", d: "PDF" })) }),
    }),
  );

describe("POST /api/jornada", () => {
  beforeEach(() => {
    batch.mockClear();
    written = 0;
    resetCeiling();
    env.DB = { prepare: () => stmt, batch };
    delete env.JOURNEY_LIMIT;
  });
  it("writes the events while under the limit, weighing the request by its events", async () => {
    const limit = vi.fn(async () => ({ success: true }));
    env.JOURNEY_LIMIT = { limit };
    expect((await send(3)).status).toBe(204);
    expect(limit).toHaveBeenCalledWith({ key: "203.0.113.7", delta: 3 });
    expect(batch.mock.calls[0]![0]).toHaveLength(3);
  });
  it("writes nothing and answers 429 over the limit", async () => {
    env.JOURNEY_LIMIT = { limit: async () => ({ success: false }) };
    expect((await send(3)).status).toBe(429);
    expect(batch).not.toHaveBeenCalled();
  });
  it("writes nothing and answers 429 once the table took its share of the day", async () => {
    written = JOURNEY_CEILING;
    expect((await send(1)).status).toBe(429);
    expect(batch).not.toHaveBeenCalled();
  });
  it("keeps writing without the binding", async () => {
    expect((await send(1)).status).toBe(204);
    expect(batch).toHaveBeenCalledOnce();
  });
});
