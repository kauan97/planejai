import { describe, expect, it, vi } from "vitest";
import { IG_LINKS_KEY, IG_LINKS_SECONDS, IG_PAGE_SECONDS, isIgPageView, serveIgPage } from "./ig-page-cache";

const NO_STORE = "private, no-cache, no-store, max-age=0, must-revalidate";
const req = (path = "/ig", init: RequestInit = {}) => new Request(`https://roteirosc.com.br${path}`, init);

function setup({ links = true, response = () => new Response("<h1>Links</h1>", { headers: { "cache-control": NO_STORE, "x-frame-options": "SAMEORIGIN", "content-type": "text/html" } }) } = {}) {
  const store = new Map<string, Response>();
  if (links) store.set(IG_LINKS_KEY, new Response("[]"));
  const cache = {
    match: vi.fn(async (k: RequestInfo | URL) => store.get(String(k))?.clone()),
    put: vi.fn(async (k: RequestInfo | URL, r: Response) => void store.set(String(k), r)),
  };
  const render = vi.fn(async (_r: Request) => response());
  const pending: Promise<unknown>[] = [];
  const view = async (request = req(), version: string | undefined = "v1") => {
    const res = await serveIgPage(request, { render, cache, version, waitUntil: (w) => void pending.push(w) });
    await Promise.all(pending);
    return res;
  };
  return { cache, render, view };
}

describe("isIgPageView", () => {
  it("takes only plain GETs of /ig, with any query", () => {
    expect(isIgPageView(req())).toBe(true);
    expect(isIgPageView(req("/ig?via=story"))).toBe(true);
    expect(isIgPageView(req("/ig?_rsc=abc"))).toBe(false);
    expect(isIgPageView(req("/ig", { headers: { rsc: "1" } }))).toBe(false);
    expect(isIgPageView(req("/ig", { method: "HEAD" }))).toBe(false);
    expect(isIgPageView(req("/ig", { method: "POST" }))).toBe(false);
    expect(isIgPageView(req("/igreja"))).toBe(false);
  });
});

describe("serveIgPage", () => {
  it("renders once and serves the same page and headers afterwards", async () => {
    const { view, render, cache } = setup();
    await view();
    const second = await view(req("/ig?via=story"));
    expect(render).toHaveBeenCalledTimes(1);
    expect(await second.text()).toBe("<h1>Links</h1>");
    expect(second.headers.get("cache-control")).toBe(NO_STORE);
    expect(second.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(second.headers.has("x-ig-cache-control")).toBe(false);
    expect(cache.put.mock.calls[0]![1].headers.get("cache-control")).toBe(`max-age=${IG_PAGE_SECONDS}`);
  });

  it("renders without the visitor's query and cookies", async () => {
    const { view, render } = setup();
    await view(req("/ig?via=story", { headers: { cookie: "a=1", "user-agent": "x" } }));
    const sent = render.mock.calls[0]![0];
    expect(sent.url).toBe("https://roteirosc.com.br/ig");
    expect(sent.headers.has("cookie")).toBe(false);
    expect(sent.headers.get("user-agent")).toBe("x");
  });

  it("never keeps the fallback page, an error or a cookie", async () => {
    for (const s of [
      setup({ links: false }),
      setup({ response: () => new Response("erro", { status: 500 }) }),
      setup({ response: () => new Response("ok", { headers: { "set-cookie": "a=1" } }) }),
    ]) {
      await s.view();
      await s.view();
      expect(s.render).toHaveBeenCalledTimes(2);
      expect(s.cache.put).not.toHaveBeenCalled();
    }
  });

  it("starts over on a new deploy and skips the cache without a version", async () => {
    const { view, render } = setup();
    await view();
    await view(req(), "v2");
    expect(render).toHaveBeenCalledTimes(2);
    await serveIgPage(req(), { render, cache: undefined, version: undefined, waitUntil: () => undefined });
    expect(render).toHaveBeenCalledTimes(3);
  });

  it("shows a published reel in at most 5 minutes", () => {
    expect(IG_LINKS_SECONDS + IG_PAGE_SECONDS).toBeLessThanOrEqual(300);
  });
});
