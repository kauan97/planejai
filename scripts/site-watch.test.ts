import { describe, expect, it, vi } from "vitest";
// @ts-expect-error plain .mjs script, no types
import { assetsOf, dataFileOf, guideOfHour, MAX_5XX, serverProblem, visitor5xx, watch } from "./site-watch.mjs";

const HTML = '<h1 class="x">Roteiro SC</h1><script src="/_next/static/a.js"></script><link href="/_next/static/b.css"> "/dados/florianopolis-ab12.json"';
type Answer = { status?: number; body?: string; fail?: boolean; headers?: Record<string, string> };
const CHALLENGE: Answer = { status: 403, body: "Just a moment...", headers: { "cf-mitigated": "challenge" } };
/** A site where `over(url, call)` decides the odd answers. */
const site = (over: (url: string, nth: number) => Answer | undefined = () => undefined) => {
  const calls: Record<string, number> = {};
  return vi.fn(async (input: string) => {
    const url = String(input);
    calls[url] = (calls[url] ?? 0) + 1;
    const a = over(url, calls[url]) ?? {};
    if (a.fail) throw new TypeError("fetch failed");
    return new Response(a.body ?? (url.includes("/dados/") ? "{}" : HTML), { status: a.status ?? 200, headers: a.headers ?? {} });
  });
};
const now = new Date("2026-12-31T12:00:00Z");
const run = async (fetcher: ReturnType<typeof site>, token?: string) => {
  const wait = vi.fn(async () => {});
  const warn = vi.fn();
  return { ...(await watch({ guide: "/destinos/bombinhas/3-dias", now, token, fetcher, wait, warn })), wait, warn };
};
const analytics = (rows: unknown) => (url: string): Answer | undefined =>
  url.includes("/zones?") ? { body: '{"result":[{"id":"z"}]}' } : url.includes("/graphql") ? { body: JSON.stringify(rows) } : undefined;
const groups = (n: number) => ({ data: { viewer: { zones: [{ httpRequestsAdaptiveGroups: [{ count: n, dimensions: { edgeResponseStatus: 500 } }] }] } } });

describe("site-watch", () => {
  it("is quiet when all is well, asks once and never counts as a visit", async () => {
    const f = site();
    const { problems, wait } = await run(f);
    expect(problems).toEqual([]);
    expect(wait).not.toHaveBeenCalled();
    const pages = f.mock.calls.map(([u]) => String(u)).filter((u) => !/\/(_next|dados)\//.test(u));
    expect(pages).toHaveLength(4);
    expect(pages.every((u) => u.includes("interno=1"))).toBe(true);
  });

  it("forgives a hiccup", async () => expect((await run(site((u, nth) => (u.includes("/planejar") && nth === 1 ? { status: 500 } : undefined)))).problems).toEqual([]));

  it.each([
    ["an error answer", "/planejar", { status: 503 }, "respondeu 503"],
    ["no connection", "/planejar", { fail: true }, "não abriu (falha de conexão)"],
    ["an empty page", "/planejar", { body: "<html></html>" }, "abriu sem o conteúdo esperado"],
    ["a guide out of Google", "/destinos/bombinhas/3-dias", { body: `${HTML}<meta name="robots" content="noindex, follow"/>` }, "está com noindex: sairia do Google"],
    ["a missing script", "/_next/static/a.js", { status: 404 }, "1 de 2 scripts ou estilos não carregaram"],
    ["broken city data", "/dados/", { body: "<html>" }, "o arquivo de dados da cidade veio quebrado"],
  ])("reports %s that lasts", async (_, path, answer, problem) => {
    const { problems } = await run(site((u) => (u.includes(path) ? answer : undefined)));
    expect(problems.map((p: { problem: string }) => p.problem)).toEqual([problem]);
  });

  it("asks again when Cloudflare challenges the first connection", async () => {
    const { problems, unseen } = await run(site((_, nth) => (nth === 1 ? CHALLENGE : undefined)));
    expect([problems, unseen]).toEqual([[], []]);
  });

  it("a page that stays challenged is unseen, never an outage", async () => {
    const { problems, unseen } = await run(site((u) => (u.includes("/planejar") ? CHALLENGE : undefined)));
    expect([problems, unseen]).toEqual([[], ["Formulário (/planejar)"]]);
  });

  it("challenged scripts do not count as missing", async () => {
    const { problems, unseen } = await run(site((u) => (u.includes("/_next/") ? CHALLENGE : undefined)));
    expect([problems, unseen]).toEqual([[], ["Página inicial"]]);
  });

  it("a plain 403 is still an outage", async () =>
    expect((await run(site((u) => (u.includes("/planejar") ? { status: 403 } : undefined)))).problems).toHaveLength(1));

  it("counts visitors' 5xx only above the threshold", async () => {
    expect((await run(site(analytics(groups(MAX_5XX - 1))), "t")).problems).toEqual([]);
    expect((await run(site(analytics(groups(MAX_5XX))), "t")).problems).toHaveLength(1);
    expect(serverProblem({ 500: 8, 503: 4 })!.problem).toContain("12 respostas de erro");
  });

  it("asks Cloudflare for visitors' requests, not the Worker's own cache lookups", async () => {
    const f = site(analytics(groups(0)));
    await visitor5xx("t", now, f);
    expect(String((f.mock.calls.at(-1) as unknown as [string, { body: string }])[1].body)).toContain("eyeball");
  });

  it("warns, and does not cry outage, without the token or the permission", async () => {
    for (const r of [await run(site()), await run(site(analytics({ errors: [{ message: "no" }] })), "t")]) {
      expect(r.problems).toEqual([]);
      expect(r.warn).toHaveBeenCalledOnce();
    }
  });

  it("takes a live guide, another one each hour", () => {
    const live = { "/": {}, "/destinos/a": {}, "/destinos/a/x": {}, "/destinos/a/y": {} };
    const later = new Date(now.getTime() + 3_600_000);
    expect(new Set([guideOfHour(live, now), guideOfHour(live, later)])).toEqual(new Set(["/destinos/a/x", "/destinos/a/y"]));
  });

  it("accepts the itinerary without a title in the HTML", async () =>
    expect((await run(site((u) => (u.includes("/roteiro?") ? { body: HTML.replace(/<h1.*<\/h1>/, "<h2>Roteiro SC</h2>") } : undefined)))).problems).toEqual([]));

  it("finds the files in the page", () => {
    expect(assetsOf(HTML + HTML)).toEqual(["/_next/static/a.js", "/_next/static/b.css"]);
    expect(dataFileOf(HTML)).toBe("/dados/florianopolis-ab12.json");
  });
});
