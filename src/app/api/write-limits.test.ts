import { beforeEach, describe, expect, it, vi } from "vitest";

const env: Record<string, unknown> = {};
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: () => ({ env, ctx: { waitUntil: () => undefined } }) }));

import { CONTENT_PAGES, contentPath } from "@/content/pages";
import { POST as avaliacao } from "./avaliacao/route";
import { POST as erro } from "./erro/route";
import { POST as evento } from "./evento/route";
import { POST as guia } from "./guia/route";
import { POST as ingresso } from "./ingresso/route";
import { POST as link } from "./link/route";
import { POST as negocio } from "./negocio/route";
import { POST as reporte } from "./reporte/route";
import { POST as vitais } from "./vitais/route";

const path = contentPath(CONTENT_PAGES[0]!);
const business = {
  tipo: "hospedagem", nome: "Pousada do Mar", destino: "bombinhas", endereco: "Rua das Garoupas, Bombas", cep: "88215-000", numero: "100",
  whatsapp: "(47) 99999-0000", oferece: ["pet"], contato_nome: "João", contato: "joao@exemplo.com", consentimento: true,
};
/** Every public route that writes to D1, but the journey (its own test): [scope, limit, handler, a body it accepts]. */
const ROUTES: [string, "BEACON_LIMIT" | "FORM_LIMIT", (r: Request) => Promise<Response>, unknown][] = [
  ["evento", "BEACON_LIMIT", evento, { e: "pdf", destino: "bombinhas" }],
  ["reporte", "BEACON_LIMIT", reporte, { destino: "florianopolis", place: "museu-naval", kind: "closed" }],
  ["vitais", "BEACON_LIMIT", vitais, { m: "LCP", v: 2140, p: "/", d: "celular" }],
  ["erro", "BEACON_LIMIT", erro, { k: "js", m: "TypeError: x is not a function", p: "/roteiro", d: "celular" }],
  ["guia", "BEACON_LIMIT", guia, { path, kind: "like" }],
  ["guia", "BEACON_LIMIT", guia, { path, read: "fim" }],
  ["ingresso", "BEACON_LIMIT", ingresso, { place: "fg-big-wheel", seller: "parksnet", source: "guia" }],
  ["link", "FORM_LIMIT", link, { path: "/r", query: "destino=bombinhas&dias=4" }],
  ["avaliacao", "FORM_LIMIT", avaliacao, { nota: 5, via: "tela", destino: "bombinhas" }],
  ["negocio", "FORM_LIMIT", negocio, business],
];
const prepare = vi.fn(() => stmt);
const stmt = { bind: () => stmt, run: async () => ({}), first: async () => null, all: async () => ({ results: [] }) };
const send = (route: (typeof ROUTES)[number]) =>
  route[2](
    new Request(`https://roteirosc.com.br/api/${route[0]}`, {
      method: "POST",
      headers: { origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0 (iPhone)", "cf-connecting-ip": "203.0.113.7", "x-turnstile": "tok" },
      body: JSON.stringify(route[3]),
    }),
  );

describe.each(ROUTES.map((r) => [`${r[0]} ${Object.keys(r[3] as object).join(",").slice(0, 20)}`, r] as const))("limit per connection: %s", (_, route) => {
  beforeEach(() => {
    prepare.mockClear();
    env.DB = { prepare };
    // negocio checks Turnstile on our host (negocio/turnstile.ts): a siteverify that passes.
    env.TURNSTILE_SECRET = "s3cret";
    vi.stubGlobal("fetch", async () => Response.json({ success: true, hostname: "roteirosc.com.br", action: "negocio" }));
    delete env.BEACON_LIMIT;
    delete env.FORM_LIMIT;
  });
  it("over the limit: 429 and D1 is never touched", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    env[route[1]] = { limit };
    expect((await send(route)).status).toBe(429);
    expect(limit).toHaveBeenCalledWith({ key: `${route[0]}:203.0.113.7`, delta: 1 });
    expect(prepare).not.toHaveBeenCalled();
  });
  it("under it, or without the binding, it writes", async () => {
    expect((await send(route)).status).not.toBe(429);
    env[route[1]] = { limit: async () => ({ success: true }) };
    prepare.mockClear();
    expect((await send(route)).status).not.toBe(429);
    expect(prepare).toHaveBeenCalled();
  });
});
