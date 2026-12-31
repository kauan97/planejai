import { describe, expect, it } from "vitest";
import { testD1 } from "@/admin/test-d1";
import { JOURNEY_INSERT, JOURNEY_PRUNE, readJourney, safeQuery } from "./journey";

const H = new Headers({ origin: "https://roteirosc.com.br" });
const HOST = "roteirosc.com.br";
const V = "visitor12345";
const TAB = "tabtabtab123";
const NOW = new Date("2026-12-24T12:00:00Z");

describe("journey beacon", () => {
  it("keeps the whitelisted kinds and drops pregnancy from the answers", () => {
    const rows = readJourney(
      {
        v: V,
        tab: TAB,
        ev: [
          { k: "pagina", i: "e001", p: "/planejar", q: "dias=5&gest=1&criancas=3,7&passo=2&interno=1", a: 4000 },
          { k: "troca", i: "e002", p: "/roteiro", d: "Dia 2 · almoco: Bar A → Bar B", rid: "abcdefabcdef", a: 0 },
          { k: "roteiro", i: "e003", p: "/roteiro", d: "bombinhas · 4 dias", s: "Dia 1: manha Praia", a: 0 },
          { k: "hack", i: "e004", d: "x" },
          { k: "clique", i: "e005", p: "https://evil", d: "PDF" },
        ],
      },
      H,
      HOST,
      NOW,
    );
    expect(rows.map((r) => r.kind)).toEqual(["pagina", "troca", "roteiro", "clique"]);
    expect(rows[0]).toMatchObject({ q: "dias=5&criancas=3%2C7&passo=2", at: "2026-12-24T11:59:56.000Z", page: "/planejar", summary: null });
    expect(rows[1]).toMatchObject({ rid: "abcdefabcdef", detail: "Dia 2 · almoco: Bar A → Bar B" });
    expect(rows[2]!.summary).toBe("Dia 1: manha Praia");
    expect(rows[3]!.page).toBeNull();
  });
  it("never keeps a text that mentions pregnancy (the chip label, audit 24/12/2026)", () => {
    const rows = readJourney(
      { v: V, tab: TAB, ev: ["🤰 Gestante", "🤰 Embarazada", "minha esposa está grávida", "PDF"].map((d, n) => ({ k: "clique", i: `g00${n}`, p: "/planejar", d })) },
      H,
      HOST,
    );
    expect(rows.map((r) => r.detail)).toEqual([null, null, null, "PDF"]);
  });

  it("refuses other sites, bad codes and caps the beacon", () => {
    expect(readJourney({ v: V, tab: TAB, ev: [{ k: "dia", i: "e006", d: "1" }] }, new Headers({ origin: "https://outro.com" }), HOST)).toEqual([]);
    expect(readJourney({ v: "x", tab: TAB, ev: [{ k: "dia", i: "e007", d: "1" }] }, H, HOST)).toEqual([]);
    expect(readJourney({ v: V, tab: TAB, ev: Array.from({ length: 90 }, () => ({ k: "dia", i: "e008", d: "1" })) }, H, HOST)).toHaveLength(60);
    expect(safeQuery("gest=1")).toBeNull();
    expect(safeQuery("Bad-Key=1&dias=3")).toBe("dias=3");
  });
  it("writes once per event id and prunes after 12 months", async () => {
    const db = testD1();
    const old = new Date(Date.now() - 366 * 86_400_000).toISOString();
    await db.prepare(JOURNEY_INSERT).bind(V, TAB, "e1", null, old, "dia", "/roteiro", "1", null, null).run();
    await db.prepare(JOURNEY_INSERT).bind(V, TAB, "e2", null, new Date().toISOString(), "dia", "/roteiro", "2", null, null).run();
    await db.prepare(JOURNEY_INSERT).bind(V, TAB, "e2", null, new Date().toISOString(), "dia", "/roteiro", "2", null, null).run(); // the copy sent again
    await db.prepare(JOURNEY_PRUNE).bind().run();
    const left = (await db.prepare("SELECT detail FROM journey_events").bind().all<{ detail: string }>()).results;
    expect(left).toEqual([{ detail: "2" }]);
  });
});
