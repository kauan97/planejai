import { describe, expect, it } from "vitest";
import { JOURNEY_INSERT } from "@/app/api/jornada/journey";
import { channelOf } from "./journey-view";
import { listTrips, tripTotals } from "./metrics";
import { testD1 } from "./test-d1";
import { swappedCount, swappedTrips, usage } from "./usage";

const DAY = { from: "2026-12-30", to: "2026-12-31" };
type Db = ReturnType<typeof testD1>;
let n = 0;
const ev = (db: Db, visitor: string, kind: string, x: { detail?: string; page?: string; q?: string; at?: string; rid?: string } = {}) =>
  db.prepare(JOURNEY_INSERT).bind(visitor, "tab", `e${n++}`, x.rid ?? null, x.at ?? `2026-12-31T12:00:${String(n % 60).padStart(2, "0")}.000Z`, kind, x.page ?? null, x.detail ?? null, x.q ?? null, null).run();
const form = (db: Db, v: string, q = "") => ev(db, v, "pagina", { page: "/planejar", q });
const trip = (db: Db, v: string, detail = "bombinhas · 3 dias · saindo de Curitiba", at?: string) => ev(db, v, "roteiro", { page: "/roteiro", detail, at });

describe("usage", () => {
  it("counts people by the furthest step and marks the biggest loss", async () => {
    const db = testD1();
    await form(db, "a");
    await form(db, "b", "passo=2");
    await form(db, "c", "passo=2");
    await form(db, "d", "passo=2");
    await ev(db, "d", "marco", { detail: "sugestoes" });
    await form(db, "e", "passo=4");
    await trip(db, "e");
    await trip(db, "e");
    const u = await usage(db, DAY);
    expect(u.steps.map((s) => s.pessoas)).toEqual([5, 4, 2, 1]);
    expect(u.steps.map((s) => s.stopped)).toEqual([1, 2, 1, 0]);
    expect(u.steps.filter((s) => s.worst).map((s) => s.key)).toEqual(["quiz"]);
    expect([u.started, u.reached]).toEqual([5, 1]);
  });

  it("leaves who only opened a ready link out of the rate", async () => {
    const db = testD1();
    await trip(db, "link");
    const u = await usage(db, DAY);
    expect([u.started, u.reached, u.byLink]).toEqual([0, 0, 1]);
    expect(u.steps[0]!.rate).toBeNull();
    expect(u.steps.some((s) => s.worst)).toBe(false);
  });

  it("groups channels by the first via, then the guide, then unknown", async () => {
    const db = testD1();
    await form(db, "a", "via=ig-reel");
    await form(db, "a", "via=google.com&passo=2");
    await trip(db, "a");
    await form(db, "b", "via=l.instagram.com");
    await form(db, "c");
    await ev(db, "c", "marco", { detail: "guia:onde-ficar" });
    await form(db, "d");
    expect((await usage(db, DAY)).channels).toEqual([
      { canal: "Instagram", comecaram: 2, chegaram: 1 },
      { canal: "Guias", comecaram: 1, chegaram: 0 },
      { canal: "Sem origem", comecaram: 1, chegaram: 0 },
    ]);
  });

  it("counts the reading only over who opened after it began to be recorded", async () => {
    const db = testD1();
    await trip(db, "old", undefined, "2026-12-30T09:00:00.000Z");
    expect((await usage(db, DAY)).reading).toBeNull();
    await trip(db, "a");
    await ev(db, "a", "leu", { detail: "1 de 3" });
    await ev(db, "a", "leu", { detail: "2 de 3" });
    await ev(db, "a", "fim");
    await trip(db, "b");
    await ev(db, "b", "leu", { detail: "1 de 10" });
    expect((await usage(db, DAY)).reading).toEqual({ opened: 2, days: [2, 1, 0], end: 1 });
  });

  it("filters by destination and by period", async () => {
    const db = testD1();
    await form(db, "a", "destino=bombinhas&passo=2");
    await form(db, "b", "passo=2");
    await form(db, "c", "destino=bombinhas&passo=2").then(() => ev(db, "old", "pagina", { page: "/planejar", at: "2026-12-20T12:00:00.000Z" }));
    expect((await usage(db, DAY)).started).toBe(3);
    expect((await usage(db, DAY, { destino: "bombinhas" })).started).toBe(2);
    expect((await usage(db, DAY, { destino: "florianopolis" })).started).toBe(1);
  });
});

it("names the channels", () => {
  expect(["ig-bio", "instagram.com", "guia-google.com", "google.com.br", "wa", "pdf", "direto", "bing.com"].map(channelOf)).toEqual(["Instagram", "Instagram", "Guias", "Google", "WhatsApp", "PDF", "Direto", "Outros"]);
});

it("narrows the trips by what was done with them", async () => {
  const db = testD1();
  const add = (id: string, visitante: string | null, cols: string, vals: string) =>
    db.prepare(`INSERT INTO trips (id, created_hour, destino, dias, versao, versoes, via, visitante${cols}) VALUES (?, '2026-12-31T12', 'bombinhas', 3, 1, 1, 'direto', ?${vals})`).bind(id, visitante).run();
  await add("t1aaaaaaaaaa", "aaaaaaaaaaaa", ", booked_at", ", '2026-12-31T12'");
  await add("t2aaaaaaaaaa", "bbbbbbbbbbbb", ", rating", ", 5");
  await add("t3aaaaaaaaaa", "cccccccccccc", ", saved_at", ", '2026-12-31T12'");
  await add("t4aaaaaaaaaa", "cccccccccccc", ", saved_at", ", '2026-12-31T12'");
  await ev(db, "cccccccccccc", "troca", { rid: "t3aaaaaaaaaa", detail: "Dia 1 · lunch: A → B" });
  const ids = async (f: object) => (await listTrips(db, { ...DAY, ...f })).map((t) => t.id);
  expect(await ids({ booked: true })).toEqual(["t1aaaaaaaaaa"]);
  expect(await ids({ rated: true })).toEqual(["t2aaaaaaaaaa"]);
  expect(await ids({ swapped: true })).toEqual(["t3aaaaaaaaaa"]);
  expect(await swappedCount(db, DAY)).toEqual({ roteiros: 1, pessoas: 1 });
  expect(await swappedTrips(db, await listTrips(db, DAY))).toEqual(new Set(["t3aaaaaaaaaa"]));
  expect((await tripTotals(db, DAY)).savedPessoas).toBe(1);
});
