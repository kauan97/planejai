import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cacheKey, createFetcher, HttpError, USER_AGENT } from "./http";

let cacheDir: string;
const noSleep = () => Promise.resolve();
const fixedNow = () => new Date("2026-11-06T12:00:00Z");

const response = (status: number, body: string, headers: Record<string, string> = {}) => new Response(body, { status, headers });

beforeEach(() => {
  cacheDir = mkdtempSync(join(tmpdir(), "planejai-http-"));
});

afterEach(() => {
  rmSync(cacheDir, { recursive: true, force: true });
});

describe("createFetcher", () => {
  it("caches successful responses and serves them without network", async () => {
    const fetchImpl = vi.fn(async () => response(200, '{"ok":1}'));
    const fetcher = createFetcher({ cacheDir, fetchImpl, now: fixedNow, sleep: noSleep });

    expect(await fetcher("https://example.org/a")).toEqual({ body: '{"ok":1}', fetchedAt: "2026-11-06" });
    expect(await fetcher("https://example.org/a")).toEqual({ body: '{"ok":1}', fetchedAt: "2026-11-06" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("sends a generic User-Agent without personal data", async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: globalThis.RequestInit) => response(200, "{}"));
    await createFetcher({ cacheDir, fetchImpl, sleep: noSleep })("https://example.org/ua");
    const headers = fetchImpl.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers["User-Agent"]).toBe(USER_AGENT);
    expect(headers["User-Agent"]).not.toMatch(/@/);
  });

  it("keys the cache by method and body, so different POST queries do not collide", () => {
    expect(cacheKey("https://x", { method: "POST", body: "a" })).not.toBe(cacheKey("https://x", { method: "POST", body: "b" }));
    expect(cacheKey("https://x")).not.toBe(cacheKey("https://x", { method: "POST" }));
  });

  it("retries 429 and 5xx, honoring Retry-After", async () => {
    const sleep = vi.fn(noSleep);
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(response(429, "slow down", { "retry-after": "3" }))
      .mockResolvedValueOnce(response(504, "timeout"))
      .mockResolvedValueOnce(response(200, "{}"));
    const fetcher = createFetcher({ cacheDir, fetchImpl, sleep, minIntervalMs: 0 });
    await expect(fetcher("https://example.org/r")).resolves.toMatchObject({ body: "{}" });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledWith(3000);
  });

  it("fails fast on 4xx other than 429", async () => {
    const fetchImpl = vi.fn(async () => response(400, "bad query"));
    const fetcher = createFetcher({ cacheDir, fetchImpl, sleep: noSleep });
    await expect(fetcher("https://example.org/bad")).rejects.toBeInstanceOf(HttpError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("retries a 2xx body rejected by `accept` and never caches it", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(response(200, "partial")).mockResolvedValueOnce(response(200, "full"));
    const fetcher = createFetcher({ cacheDir, fetchImpl, sleep: noSleep, minIntervalMs: 0 });
    const accept = (body: string) => body === "full";
    await expect(fetcher("https://example.org/p", { accept })).resolves.toMatchObject({ body: "full" });
    expect(readdirSync(cacheDir)).toHaveLength(1);
  });

  it("gives up after the configured retries", async () => {
    const fetchImpl = vi.fn(async () => response(503, "down"));
    const fetcher = createFetcher({ cacheDir, fetchImpl, sleep: noSleep, retries: 2, minIntervalMs: 0 });
    await expect(fetcher("https://example.org/down")).rejects.toThrow("HTTP 503");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("bypasses the cache with refresh", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(response(200, "v1")).mockResolvedValueOnce(response(200, "v2"));
    await createFetcher({ cacheDir, fetchImpl, sleep: noSleep })("https://example.org/v");
    const fresh = await createFetcher({ cacheDir, fetchImpl, sleep: noSleep, refresh: true })("https://example.org/v");
    expect(fresh.body).toBe("v2");
  });

  it("waits between requests to the same host", async () => {
    let clock = 0;
    const sleep = vi.fn(async (ms: number) => {
      clock += ms;
    });
    const fetchImpl = vi.fn(async () => response(200, "{}"));
    const fetcher = createFetcher({ cacheDir, fetchImpl, sleep, now: () => new Date(clock), minIntervalMs: 1000 });
    await fetcher("https://example.org/1");
    await fetcher("https://example.org/2");
    expect(sleep).toHaveBeenCalledWith(1000);
  });
});
