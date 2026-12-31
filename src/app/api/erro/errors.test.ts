import { beforeEach, describe, expect, it } from "vitest";
import { siteErrors } from "@/admin/site-errors";
import { testD1 } from "@/admin/test-d1";
import { cleanMessage, DAILY_CEILING, ERROR_PRUNE, ERROR_UPSERT, OMITTED, readError, screenOf } from "./errors";

const HOST = "roteirosc.com.br";
const headers = new Headers({ origin: `https://${HOST}`, "user-agent": "Mozilla/5.0 (iPhone)" });
const body = { k: "js", m: "TypeError: x is null", p: "/roteiro", d: "celular" };

describe("cleanMessage", () => {
  it("keeps what helps to find the bug", () => {
    for (const m of ["TypeError: x is null", "Cannot read properties of undefined (reading 'map')", "Minified React error #418"]) expect(cleanMessage(m)).toBe(m);
  });
  it.each([
    ["Invalid URL https://roteirosc.com.br/r/ab12?x=1 here", "Invalid URL (url) here"],
    ["bad /roteiro?destino=bombinhas&dias=4", "bad (url)"],
    ["failed at /r/AbC123", "failed at (caminho)"],
    ["user joao@exemplo.com.br", "user (email)"],
    ["phone 47999990000", "phone #"],
    ['Unexpected token \'a\', "{"adultos":2" is not valid JSON', "Unexpected token (texto)"],
    ['JSON Parse error: Unexpected identifier "Maria"', "JSON Parse error: Unexpected identifier (texto)"],
    ["could not read 'viagem da Maria'", "could not read (texto)"],
  ])("cleans %s", (raw, clean) => expect(cleanMessage(raw)).toBe(clean));
  it.each(["x ?gest=1", "x &gest=1", '{"gest":true}', "gestante", "gest"])("omits all of it when it may tell a pregnancy: %s", (m) => expect(cleanMessage(m)).toBe(OMITTED));
  it("does not mistake 'digest' or 'suggest' for it", () => expect(cleanMessage("a digest property, suggest x")).toBe("a digest property, suggest x"));
  it.each(["Script error.", "ResizeObserver loop limit exceeded", "AbortError: The user aborted a request."])("drops noise: %s", (m) => expect(cleanMessage(m)).toBeNull());
  it("is short", () => expect(cleanMessage("ab ".repeat(200))!.length).toBeLessThanOrEqual(160));
});

describe("readError", () => {
  it("reads a valid one", () => expect(readError(body, headers, HOST)).toEqual({ kind: "js", message: body.m, page: "roteiro", device: "celular" }));
  it.each([{ k: "x" }, { d: "tv" }, { p: "roteiro" }, { p: "/admin/metricas" }, { m: 1 }, { m: "a".repeat(401) }])("refuses %o", (bad) => expect(readError({ ...body, ...bad }, headers, HOST)).toBeNull());
  it("refuses other sites and bots", () => {
    expect(readError(body, new Headers({ origin: "https://outro.com" }), HOST)).toBeNull();
    expect(readError(body, new Headers({ origin: `https://${HOST}`, "user-agent": "Googlebot" }), HOST)).toBeNull();
    expect(readError(body, new Headers({ "user-agent": "Mozilla/5.0 (iPhone)" }), HOST)).toBeNull();
  });
  it("names the screen, never the address", () => {
    expect(["/", "/es", "/es/roteiro", "/r/AbC123", "/viagens", "/destinos/bombinhas/3-dias", "/qualquer/coisa"].map(screenOf)).toEqual(["home", "es/home", "es/roteiro", "roteiro", "viagens", "guia", "outra"]);
  });
});

describe("in the database", () => {
  let db: ReturnType<typeof testD1>;
  const add = (day: string, device = "celular", kind = "js", message = "x") => db.prepare(ERROR_UPSERT).bind(day, "roteiro", device, kind, message).run();
  beforeEach(() => void (db = testD1()));

  it("adds up per message and splits the devices", async () => {
    await add("2026-12-31");
    await add("2026-12-31");
    await add("2026-12-30", "computador");
    await add("2026-12-30", "celular", "tela", "y");
    const got = await siteErrors(db, "2026-12-30", "2026-12-31");
    expect(got).toMatchObject({ total: 4, screens: 1, loads: 0 });
    expect(got!.rows.map((r) => [r.kind, r.n, r.phone, r.computer, r.last])).toEqual([
      ["tela", 1, 1, 0, "2026-12-30"],
      ["js", 3, 2, 1, "2026-12-31"],
    ]);
  });

  it("stops at the daily ceiling, for new and known messages, and starts again the next day", async () => {
    db.sql.exec(`INSERT INTO site_errors VALUES ('2026-12-31', 'home', 'celular', 'js', 'x', ${DAILY_CEILING - 1})`);
    for (const m of ["a", "a", "b"]) await add("2026-12-31", "celular", "js", m);
    expect((await siteErrors(db, "2026-12-31", "2026-12-31"))!.total).toBe(DAILY_CEILING);
    await add("2027-01-01");
    expect((await siteErrors(db, "2027-01-01", "2027-01-01"))!.total).toBe(1);
  });

  it("forgets after 90 days", async () => {
    await add("2020-01-01");
    await db.prepare(ERROR_PRUNE).run();
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM site_errors").get()).toEqual({ n: 0 });
  });

  it("says it could not read, instead of 'no errors', without the table", async () => {
    db.sql.exec("DROP TABLE site_errors");
    expect(await siteErrors(db, "2026-12-31", "2026-12-31")).toBeNull();
  });
});
