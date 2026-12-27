import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { checkTurnstile, SITEVERIFY, TURNSTILE_HEADER } from "./turnstile";

const headers = (token?: string) => new Headers({ ...(token ? { [TURNSTILE_HEADER]: token } : {}), "cf-connecting-ip": "203.0.113.9" });
const answer = (body: unknown, status = 200) => async (url: RequestInfo | URL, init?: RequestInit) => {
  expect(String(url)).toBe(SITEVERIFY);
  const sent = init?.body as URLSearchParams;
  expect(sent.get("secret")).toBe("s3cret");
  expect(sent.get("remoteip")).toBe("203.0.113.9");
  return new Response(JSON.stringify(body), { status });
};

describe("Turnstile on the business form", () => {
  it("passes a good token from our host", async () => {
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", answer({ success: true, hostname: "roteirosc.com.br", action: "negocio" }))).toBe("ok");
  });

  it("refuses a missing, failed or foreign token", async () => {
    const never = async () => {
      throw new Error("no call without a token");
    };
    expect(await checkTurnstile("s3cret", headers(), "roteirosc.com.br", never)).toBe("refused");
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", answer({ success: false }))).toBe("refused");
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", answer({ success: true, hostname: "copia.example", action: "negocio" }))).toBe("refused");
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", answer({ success: true, hostname: "roteirosc.com.br", action: "outro" }))).toBe("refused");
  });

  it("without the secret: local passes, production is unavailable (never silently open)", async () => {
    expect(await checkTurnstile(undefined, headers(), "localhost:3000")).toBe("ok");
    expect(await checkTurnstile(undefined, headers("tok"), "roteirosc.com.br")).toBe("unavailable");
  });

  it("Cloudflare down is unavailable, not a pass", async () => {
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", answer({}, 500))).toBe("unavailable");
    expect(await checkTurnstile("s3cret", headers("tok"), "roteirosc.com.br", async () => Promise.reject(new Error("net")))).toBe("unavailable");
  });

  it("the client asks for the same action", () => {
    expect(readFileSync("src/app/(pt)/(conteudo)/cadastre-seu-negocio/turnstile-client.ts", "utf8")).toContain('action: "negocio"');
  });

  it("the route checks it after the rate limit and before the database and the e-mail", () => {
    const route = readFileSync("src/app/api/negocio/route.ts", "utf8");
    const at = route.indexOf("checkTurnstile(");
    expect(at).toBeGreaterThan(route.indexOf("overLimit("));
    expect(at).toBeLessThan(route.indexOf("BUSINESS_INSERT).bind"));
    expect(at).toBeLessThan(route.indexOf("waitUntil(mailReceived("));
  });
});
