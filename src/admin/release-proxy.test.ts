import { describe, expect, it, vi } from "vitest";
import { signSession } from "./auth";
import { cookieValue, RELEASE_BASE, serveReleaseAsset } from "./release-proxy";

const KEY = "k".repeat(40);
const NOW = 1_800_000_000_000;
const ASSET = "video-04-natal-vale-d284baac-video-04-natal-vale.mp4";

async function call(path: string, init: { cookie?: string; range?: string; method?: string; upstream?: Response } = {}) {
  const fetchMock = vi.fn(async () => init.upstream ?? new Response("abc", { status: 206, headers: { "content-length": "3", "content-range": "bytes 0-2/99", "content-type": "application/octet-stream" } }));
  const headers: Record<string, string> = {};
  if (init.cookie) headers.cookie = init.cookie;
  if (init.range) headers.range = init.range;
  const res = await serveReleaseAsset(new Request(`https://roteirosc.com.br${path}`, { method: init.method ?? "GET", headers }), {
    sessionKey: KEY,
    fetch: fetchMock as unknown as typeof fetch,
    now: NOW,
  });
  return { res, fetchMock };
}

const loggedIn = async () => `a=1; __Host-admin=${(await signSession(KEY, NOW)).value}`;

describe("serveReleaseAsset", () => {
  it("refuses without a valid session and never fetches", async () => {
    const { res, fetchMock } = await call(`/admin/release/${ASSET}`, { cookie: "__Host-admin=1.abc" });
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("streams the release asset as video/mp4 with the player's Range", async () => {
    const { res, fetchMock } = await call(`/admin/release/${ASSET}`, { cookie: await loggedIn(), range: "bytes=0-2" });
    expect(fetchMock).toHaveBeenCalledWith(RELEASE_BASE + ASSET, expect.objectContaining({ headers: { range: "bytes=0-2" } }));
    expect(res.status).toBe(206);
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(res.headers.get("content-range")).toBe("bytes 0-2/99");
    expect(await res.text()).toBe("abc");
  });

  it("only serves video assets of our release", async () => {
    const cookie = await loggedIn();
    for (const path of ["/admin/release/capa.jpg", "/admin/release/..%2Fx.mp4", "/admin/release/a/b.mp4", "/admin/release/"]) {
      const { res, fetchMock } = await call(path, { cookie });
      expect(res.status, path).toBe(404);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  });

  it("maps upstream failures and rejects other methods", async () => {
    const cookie = await loggedIn();
    expect((await call(`/admin/release/${ASSET}`, { cookie, upstream: new Response(null, { status: 404 }) })).res.status).toBe(404);
    expect((await call(`/admin/release/${ASSET}`, { cookie, upstream: new Response(null, { status: 500 }) })).res.status).toBe(502);
    expect((await call(`/admin/release/${ASSET}`, { cookie, method: "POST" })).res.status).toBe(405);
  });
});

describe("cookieValue", () => {
  it("finds one cookie among many", () => {
    expect(cookieValue("a=1; __Host-admin=x.y; b=2", "__Host-admin")).toBe("x.y");
    expect(cookieValue(null, "a")).toBeUndefined();
  });
});
