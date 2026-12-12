import { createVerify, generateKeyPairSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  accessToken,
  buildReport,
  canonicalMismatches,
  gscClient,
  type Inspection,
  parseKey,
  parseSitemap,
  type ReportInput,
  type Row,
  SCOPE_READ,
  signAssertion,
  staleInspections,
  strikingDistance,
} from "./gsc";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const key = parseKey(JSON.stringify({ type: "service_account", client_email: "gsc-reader@x.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }), token_uri: "https://oauth2.googleapis.com/token" }));

type Call = { url: string; init?: RequestInit };
function fakeFetch(handler: (c: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const c = { url: String(url), init };
    calls.push(c);
    const { status = 200, body } = handler(c);
    return new Response(status === 204 ? null : typeof body === "string" ? body : JSON.stringify(body), { status });
  }) as typeof fetch;
  return { f, calls };
}

describe("auth", () => {
  it("rejects a key that is not a service account", () => {
    expect(() => parseKey(JSON.stringify({ type: "authorized_user" }))).toThrow(/conta de serviço/);
  });

  it("signs an RS256 assertion the public key verifies, with the claims Google expects", () => {
    const jwt = signAssertion(key, SCOPE_READ, 1_000);
    const [h = "", p = "", s = ""] = jwt.split(".");
    expect(JSON.parse(Buffer.from(h, "base64url").toString())).toEqual({ alg: "RS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(p, "base64url").toString())).toEqual({ iss: key.client_email, scope: SCOPE_READ, aud: key.token_uri, iat: 1_000, exp: 4_600 });
    expect(createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey, s, "base64url")).toBe(true);
  });

  it("exchanges the assertion for a token and surfaces Google's refusal", async () => {
    const ok = fakeFetch(() => ({ body: { access_token: "tok" } }));
    expect(await accessToken(key, SCOPE_READ, ok.f)).toBe("tok");
    const body = new URLSearchParams(String(ok.calls[0]!.init?.body));
    expect(body.get("grant_type")).toBe("urn:ietf:params:oauth:grant-type:jwt-bearer");
    const bad = fakeFetch(() => ({ status: 400, body: { error: "invalid_grant", error_description: "Invalid JWT Signature." } }));
    await expect(accessToken(key, SCOPE_READ, bad.f)).rejects.toThrow(/Invalid JWT Signature/);
  });
});

describe("client", () => {
  const site = "sc-domain:roteirosc.com.br";

  it("paginates search analytics past 25k rows and asks for fresh data", async () => {
    const row: Row = { keys: ["x"], clicks: 0, impressions: 1, ctr: 0, position: 9 };
    const { f, calls } = fakeFetch((c) => {
      const start = (JSON.parse(String(c.init?.body)) as { startRow: number }).startRow;
      return { body: { rows: Array(start === 0 ? 25000 : 3).fill(row) } };
    });
    const rows = await gscClient("tok", site, f).query("2026-12-03", "2026-12-12", ["query"]);
    expect(rows).toHaveLength(25003);
    expect(calls[0]!.url).toBe("https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aroteirosc.com.br/searchAnalytics/query");
    expect(JSON.parse(String(calls[0]!.init?.body))).toMatchObject({ dimensions: ["query"], dataState: "all", startRow: 0 });
    expect((calls[0]!.init?.headers as Record<string, string>).authorization).toBe("Bearer tok");
  });

  it("inspects a URL against the property and keeps the result link", async () => {
    const { f, calls } = fakeFetch(() => ({ body: { inspectionResult: { inspectionResultLink: "https://search.google.com/x", indexStatusResult: { verdict: "PASS", coverageState: "Enviada e indexada" } } } }));
    const r = await gscClient("tok", site, f).inspect("https://roteirosc.com.br/destinos/garopaba/praias");
    expect(JSON.parse(String(calls[0]!.init?.body))).toEqual({ inspectionUrl: "https://roteirosc.com.br/destinos/garopaba/praias", siteUrl: site, languageCode: "pt-BR" });
    expect(r).toEqual({ url: "https://roteirosc.com.br/destinos/garopaba/praias", link: "https://search.google.com/x", status: { verdict: "PASS", coverageState: "Enviada e indexada" } });
  });

  it("resubmits the sitemap with PUT on the encoded feed path", async () => {
    const { f, calls } = fakeFetch(() => ({ status: 204, body: "" }));
    await gscClient("tok", site, f).submitSitemap("https://roteirosc.com.br/sitemap.xml");
    expect(calls[0]!.init?.method).toBe("PUT");
    expect(calls[0]!.url).toBe("https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Aroteirosc.com.br/sitemaps/https%3A%2F%2Froteirosc.com.br%2Fsitemap.xml");
  });

  it("turns an API error into a message with the status", async () => {
    const { f } = fakeFetch(() => ({ status: 403, body: { error: { message: "User does not have sufficient permission" } } }));
    await expect(gscClient("tok", site, f).sitemaps()).rejects.toThrow(/403.*sufficient permission/);
  });
});

it("parses loc and lastmod from our sitemap format", () => {
  const xml = `<urlset><url>\n<loc>https://roteirosc.com.br/</loc>\n<xhtml:link rel="alternate" hreflang="es" href="https://roteirosc.com.br/es" />\n<lastmod>2026-12-02</lastmod>\n</url><url><loc>https://roteirosc.com.br/destinos</loc></url></urlset>`;
  expect(parseSitemap(xml)).toEqual([{ url: "https://roteirosc.com.br/", lastmod: "2026-12-02" }, { url: "https://roteirosc.com.br/destinos", lastmod: undefined }]);
});

describe("report", () => {
  const u = (p: string) => `https://roteirosc.com.br${p}`;
  const inspections: Inspection[] = [
    { url: u("/destinos/florianopolis/3-dias"), status: { verdict: "PASS", coverageState: "Enviada e indexada", lastCrawlTime: "2026-12-08T10:00:00Z" } },
    { url: u("/destinos/urubici/inverno"), status: { verdict: "NEUTRAL", coverageState: "Detectada, mas não indexada" }, link: "https://search.google.com/i1" },
    { url: u("/destinos/garopaba/praias"), status: { verdict: "NEUTRAL", coverageState: "URL desconhecida para o Google" } },
    { url: u("/destinos/bombinhas/praias"), status: { verdict: "NEUTRAL", coverageState: "Cópia, o Google escolheu outra canônica", userCanonical: u("/destinos/bombinhas/praias"), googleCanonical: u("/destinos/bombinhas") } },
  ];
  const published = new Map([
    [u("/destinos/florianopolis/3-dias"), "2026-12-01"],
    [u("/destinos/urubici/inverno"), "2026-12-02"],
    [u("/destinos/garopaba/praias"), "2026-12-10"],
    [u("/destinos/bombinhas/praias"), "2026-12-04"],
  ]);
  const row = (keys: string[], impressions: number, position: number, clicks = 0): Row => ({ keys, clicks, impressions, ctr: impressions ? clicks / impressions : 0, position });
  const input: ReportInput = {
    site: "sc-domain:roteirosc.com.br",
    today: "2026-12-12",
    start: "2026-12-03",
    end: "2026-12-12",
    totals: row([], 120, 14.2, 3),
    byQuery: [row(["roteiro 3 dias florianopolis"], 40, 9.1, 2)],
    byPage: [row([u("/destinos/florianopolis/3-dias")], 80, 8.4, 3)],
    byPageQuery: [row([u("/destinos/florianopolis/3-dias"), "roteiro 3 dias florianopolis"], 40, 9.1), row([u("/destinos/urubici/inverno"), "urubici neve"], 3, 12), row([u("/"), "roteiro sc"], 9, 1.2)],
    byCountry: [row(["bra"], 110, 14), row(["arg"], 10, 30)],
    byDevice: [row(["MOBILE"], 90, 13)],
    sitemaps: [{ path: u("/sitemap.xml"), lastSubmitted: "2026-12-03T12:00:00Z", lastDownloaded: "2026-12-11T08:00:00Z", errors: "0", warnings: "0", contents: [{ type: "web", submitted: "62" }] }],
    inspections,
    published,
    homeGuides: ["/destinos/florianopolis/3-dias", "/destinos/florianopolis/trilhas"],
  };

  it("asks for manual indexing only after STALE_DAYS out of the index", () => {
    expect(staleInspections(input).map((s) => [s.url, s.days])).toEqual([
      [u("/destinos/urubici/inverno"), 10],
      [u("/destinos/bombinhas/praias"), 8],
    ]);
  });

  it("flags a Google canonical different from ours", () => {
    expect(canonicalMismatches(inspections).map((x) => x.url)).toEqual([u("/destinos/bombinhas/praias")]);
  });

  it("keeps striking-distance queries only (position 5–20, 5+ impressions)", () => {
    expect(strikingDistance(input.byPageQuery).map((r) => r.keys[1])).toEqual(["roteiro 3 dias florianopolis"]);
  });

  it("writes the summary, the manual list with links and marks home guides and Spanish-speaking countries", () => {
    const md = buildReport(input);
    expect(md).toContain("Indexadas: **1 de 4**");
    expect(md).toContain("| /destinos/urubici/inverno | 10 | Detectada, mas não indexada | [inspeção](https://search.google.com/i1) |");
    expect(md).not.toMatch(/\| \/destinos\/garopaba\/praias \| \d+ \|.*inspeção/);
    expect(md).toContain("| /destinos/florianopolis/3-dias 🏠 | 3 | 80 |");
    expect(md).toContain("Na home e sem nenhuma impressão: /destinos/florianopolis/trilhas.");
    expect(md).toContain("| ARG ⭐ |");
    expect(md).toContain("62 URLs, erros 0");
  });

  it("keeps a non-canonical origin whole, so an http:// duplicate is visible", () => {
    const md = buildReport({ ...input, byPage: [row([u("/")], 30, 4), row(["http://roteirosc.com.br/"], 1, 9)] });
    expect(md).toContain("| / | 0 | 30 |");
    expect(md).toContain("| http://roteirosc.com.br/ | 0 | 1 |");
  });
});
