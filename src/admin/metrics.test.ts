import { describe, expect, it, vi } from "vitest";
import { addFeed, cityName, FEED_UPSERT } from "@/app/api/feed";
import { readEvent } from "@/app/api/evento/event";
import { MILESTONES, readPlaces, readSummary, recordTrip, recordTripAction, SUMMARY_KEYS } from "@/app/api/evento/trips";
import { tripSummary } from "@/app/(pt)/(app)/_ui/track";
import { brDay } from "@/app/api/day";
import { delta, insights, overview, tripsPerDay, p75, rate, recentFeedback, recentTrips, topPlaces, tripTotals, vitalTone } from "./metrics";
import { loadBell, markBellSeen, openBellItem } from "./notifications";
import { testD1 } from "./test-d1";

const NOW = new Date("2026-12-18T12:00:00Z");
const RID = "abcdef123456";
const SUMMARY = readSummary({ dias: 4, versao: 1, mes: 1, adultos: 2, criancas: 1, categoria: "conforto", ocasiao: "familia", orcamento: "2-5k", uf: "pr" })!;

describe("the itinerary summary never carries sensitive data (gestante, ages, diet)", () => {
  it("tripSummary keeps only whitelisted fields and turns the budget into a band and the origin into a state", () => {
    const s = tripSummary({ destino: "florianopolis", dias: 5, versao: 2, mes: 1, adultos: 2, criancas: 2, categoria: "any", ocasiao: "familia", orcamento: 4200, origem: "4106902", places: ["jurere"] });
    expect(s).toEqual({ dias: 5, versao: 2, mes: 1, adultos: 2, criancas: 2, ocasiao: "familia", orcamento: "2-5k", uf: "pr" });
    expect(Object.keys(s).every((k) => (SUMMARY_KEYS as readonly string[]).includes(k))).toBe(true);
  });
  it("readSummary drops anything else the browser sends", () => {
    const s = readSummary({ dias: 3, gest: 1, idades: [2, 5], cozinha: "vegana", orcamento: 3500, uf: "PR<" });
    expect(JSON.stringify(s)).not.toMatch(/gest|idades|cozinha|vegana/);
    expect(s).toMatchObject({ dias: 3, orcamento: null, origemUf: null });
  });
  it("readPlaces keeps unique slugs, at most 80", () => {
    expect(readPlaces(["a", "a", "B!", 3, "praia-mole"])).toEqual(["a", "praia-mole"]);
    expect(readPlaces(Array.from({ length: 200 }, (_, i) => `p${i}`))).toHaveLength(80);
  });
  it("the beacon accepts the trip only with a valid id", () => {
    const h = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
    const ok = readEvent({ e: "roteiro", destino: "urubici", rid: RID, t: { dias: 2, gest: 1 }, p: ["belvedere"] }, h, "roteirosc.com.br");
    expect(ok).toMatchObject({ rid: RID, places: ["belvedere"], summary: { dias: 2 } });
    expect(readEvent({ e: "roteiro", destino: "urubici", rid: "x", p: ["belvedere"] }, h, "roteirosc.com.br")).toMatchObject({ rid: null, places: [], summary: null });
  });
});

describe("trips and the places ranking (real SQL)", () => {
  it("one row per itinerary; another version is a variation; places counted once", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: ["belvedere", "morro-da-igreja"] }, NOW);
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: { ...SUMMARY, versao: 2 }, places: ["belvedere"] }, NOW);
    const [t] = await recentTrips(db);
    expect(t).toMatchObject({ id: RID, destino: "urubici", created_hour: "2026-12-18T12", versao: 2, versoes: 2, origem_uf: "pr", orcamento: "2-5k" });
    expect(await topPlaces(db, NOW)).toEqual([
      { destino: "urubici", place_id: "belvedere", roteiro: 1, pdf: 0 },
      { destino: "urubici", place_id: "morro-da-igreja", roteiro: 1, pdf: 0 },
    ]);
  });
  it("only the first PDF counts; it also counts the places and rings the first-PDF milestone", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: ["belvedere"] }, NOW);
    await recordTripAction(db, { rid: RID, event: "pdf", destino: "urubici", places: ["belvedere"] }, NOW);
    await recordTripAction(db, { rid: RID, event: "pdf", destino: "urubici", places: ["belvedere"] }, new Date(NOW.getTime() + 60_000));
    await recordTripAction(db, { rid: RID, event: "salvar", destino: "urubici", places: [] }, NOW);
    expect((await recentTrips(db))[0]).toMatchObject({ pdf_at: NOW.toISOString(), saved_at: NOW.toISOString(), shared_at: null });
    expect(await tripTotals(db)).toMatchObject({ n: 1, pdf: 1, saved: 1, shared: 0 });
    expect((await topPlaces(db, NOW))[0]).toMatchObject({ roteiro: 1, pdf: 1 });
    const titles = db.sql.prepare("SELECT title FROM admin_feed ORDER BY id").all().map((r) => (r as { title: string }).title);
    expect(titles).toEqual(["Primeiro roteiro registrado", "Primeiro PDF de Urubici"]);
  });
  it("counts itineraries per Brasília day (02h UTC is still yesterday there)", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, new Date("2026-12-18T02:30:00Z"));
    await recordTrip(db, { rid: "bbbbbb123456", destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, NOW);
    expect([...(await tripsPerDay(db))]).toEqual([
      ["2026-12-17", 1],
      ["2026-12-18", 1],
    ]);
  });
  it("milestones are round totals", () => {
    expect(MILESTONES.slice(0, 4)).toEqual([1, 10, 25, 50]);
  });
  it("an unknown destination is ignored", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "paris", via: "direto", summary: SUMMARY, places: [] }, NOW);
    expect(await recentTrips(db)).toEqual([]);
  });
});

describe("the bell", () => {
  it("addFeed groups the same thing on the same day and marks it unseen again", async () => {
    const db = testD1();
    const item = { kind: "curtida" as const, dedupe: "curtida:2026-12-18:like:/destinos/urubici/cachoeiras", title: "Curtida em guia", detail: "/destinos/urubici/cachoeiras", href: "/admin/interacoes#guias" };
    await addFeed(db, item, NOW);
    await markBellSeen(db, NOW);
    await addFeed(db, item, NOW);
    const bell = await loadBell(db, NOW);
    expect(bell).toHaveLength(1);
    expect(bell[0]).toMatchObject({ kind: "curtida", count: 2 });
  });
  it("addFeed never throws (a vote must not break)", async () => {
    const broken = { prepare: () => ({ bind: () => ({ run: () => Promise.reject(new Error("D1 down")) }) }) };
    await expect(addFeed(broken, { kind: "reporte", dedupe: "x", title: "t" })).resolves.toBeUndefined();
    expect(FEED_UPSERT).toMatch(/seen_at = NULL/);
  });
  it("yesterday's summary shows once, until opened; opening goes to Métricas", async () => {
    const db = testD1();
    db.sql.exec("INSERT INTO events (day, event, destino, via, n) VALUES ('2026-12-17', 'roteiro', 'urubici', 'direto', 3), ('2026-12-17', 'pdf', 'urubici', 'direto', 1)");
    const [r] = await loadBell(db, NOW);
    expect(r).toMatchObject({ key: "r2026-12-17", kind: "resumo", title: "Ontem: 3 roteiros, 1 PDF" });
    expect(await openBellItem(db, r!.key, NOW)).toBe("/admin/metricas");
    expect(await loadBell(db, NOW)).toEqual([]);
  });
  it("warns when the site stopped sending events for 2 days", async () => {
    const db = testD1();
    db.sql.exec("INSERT INTO events (day, event, destino, via, n) VALUES ('2026-12-14', 'inicio', 'urubici', 'direto', 3)");
    expect((await loadBell(db, NOW)).map((i) => i.kind)).toEqual(["saude"]);
  });
  it("today counts in the 7-day numbers (the panel is live)", async () => {
    const db = testD1();
    db.sql.exec("INSERT INTO events (day, event, destino, via, n) VALUES ('2026-12-18', 'inicio', 'urubici', 'direto', 50)");
    const o = await overview(db, NOW);
    expect(o.kpis.find((k) => k.label === "Inícios")?.d.now).toBe(50);
    expect(o.now.inicio).toBe(50);
  });
  it("a low rating goes to the top of the bell", async () => {
    const db = testD1();
    await addFeed(db, { kind: "avaliacao", dedupe: "a1", title: "Avaliação 2★ · Urubici" }, new Date("2026-12-18T08:00:00Z"));
    await addFeed(db, { kind: "curtida", dedupe: "c1", title: "Curtida em guia" }, NOW);
    expect((await loadBell(db, NOW)).map((i) => [i.kind, i.low ?? false])).toEqual([
      ["avaliacao", true],
      ["curtida", false],
    ]);
  });
  it("a feed item opens its admin screen, never an outside link", async () => {
    const db = testD1();
    await addFeed(db, { kind: "avaliacao", dedupe: "a1", title: "Avaliação 5★ · Urubici", href: "https://evil.example" }, NOW);
    const [f] = await loadBell(db, NOW);
    expect(await openBellItem(db, f!.key, NOW)).toBe("/admin/interacoes");
    expect(await loadBell(db, NOW)).toEqual([]);
  });
  it("Claude deliveries open the post history", async () => {
    const db = testD1();
    db.sql.exec("INSERT INTO social_activity (post_id, revision, actor, kind, created_at) VALUES ('video-01', 2, 'claude', 'revisao', '2026-12-18T10:00:00Z')");
    const [c] = await loadBell(db, NOW);
    expect(c).toMatchObject({ kind: "entrega", title: "Revisão 2 pronta: video-01" });
    expect(await openBellItem(db, c!.key, NOW)).toBe("/admin/post/video-01?rev=2#historico");
  });
  it("city names are readable in the stored titles", () => {
    expect(cityName("florianopolis")).toBe("Floripa");
    expect(cityName("xyz")).toBe("xyz");
  });
});

describe("metrics", () => {
  it("delta in percent, and 'n pequeno' below 30", () => {
    expect(delta(150, 100)).toEqual({ now: 150, before: 100, pct: 50, small: false });
    expect(delta(5, 0)).toMatchObject({ pct: null, small: true });
    expect(rate(1, 0)).toBeNull();
  });
  it("p75 of the vitals buckets and the traffic light", () => {
    expect(p75([{ upto: 1000, n: 70 }, { upto: 2500, n: 10 }, { upto: 4000, n: 20 }])).toBe(2500);
    expect(p75([])).toBeNull();
    expect(vitalTone("LCP", 2400)).toBe("verde");
    expect(vitalTone("INP", 600)).toBe("vermelho");
    expect(vitalTone("CLS", null)).toBe("cinza");
  });
  it("overview: unique trips, form reach that never passes 100%, and 28 days of bars ending today", async () => {
    const db = testD1();
    db.sql.exec(
      "INSERT INTO events (day, event, destino, via, n) VALUES ('2026-12-17', 'inicio', 'urubici', 'instagram', 10), ('2026-12-17', 'roteiro', 'urubici', 'instagram', 12), ('2026-12-17', 'pdf', 'urubici', 'instagram', 1)",
    );
    db.sql.exec("INSERT INTO clicks (day, detail, destino, n) VALUES ('2026-12-17', 'tempo-1-2', 'urubici', 3), ('2026-12-17', 'hospedagem-booking', 'urubici', 1)");
    db.sql.exec("INSERT INTO feedback (created_at, destino, nota, via) VALUES ('2026-12-16', 'urubici', 5, 'tela'), ('2026-12-16', 'urubici', 4, 'pdf')");
    // Page loads = TTFB beacons; LCP of the same load must not count twice.
    db.sql.exec(
      "INSERT INTO vitals (day, metric, page, device, upto, n) VALUES ('2026-12-17', 'TTFB', 'home', 'celular', 400, 5), ('2026-12-17', 'TTFB', 'guia', 'computador', 800, 2), ('2026-12-17', 'LCP', 'home', 'celular', 2000, 6), ('2026-12-18', 'TTFB', 'home', 'celular', 200, 3), ('2026-12-08', 'TTFB', 'home', 'celular', 200, 4)",
    );
    // 02:30 UTC on the 18th is still the 17th in Brasília; NOW (12:00 UTC) is the 18th.
    await recordTrip(db, { rid: RID, destino: "urubici", via: "instagram", summary: SUMMARY, places: [] }, new Date("2026-12-18T02:30:00Z"));
    await recordTrip(db, { rid: "bbbbbb123456", destino: "urubici", via: "instagram", summary: SUMMARY, places: [] }, NOW);
    await recordTripAction(db, { rid: RID, event: "pdf", destino: "urubici", places: [] }, NOW);
    const o = await overview(db, NOW);
    expect(o.today).toBe("2026-12-18");
    expect(o.funnel28).toEqual({ inicio: 10, form: 3, roteiro: 2, kept: 1 });
    expect(o.kpis.find((k) => k.label === "Roteiros")).toMatchObject({ d: { now: 2, before: 0 } });
    expect(o.kpis[0]).toMatchObject({ label: "Acessos", d: { now: 10, before: 4 } });
    expect(o.perDay).toHaveLength(28);
    expect(o.perDay.at(-1)).toEqual({ day: "2026-12-18", acessos: 3, roteiro: 1, kept: 0, inicio: 0 });
    expect(o.perDay.at(-2)).toEqual({ day: "2026-12-17", acessos: 7, roteiro: 1, kept: 1, inicio: 10 });
    // Yesterday (17th, Brasília) up to 09h, the hour of NOW in Brasília: the 02:30 UTC trip is 23h30 on the 17th, so out.
    expect(o.now).toEqual({ acessos: 3, inicio: 0, roteiro: 1, kept: 0, yesterdaySameHour: 0 });
    expect(o.perHour).toHaveLength(24);
    expect(o.perHour.at(-1)).toEqual({ hour: "2026-12-18T12", roteiro: 1, kept: 0 });
    expect(o.perHour.find((h) => h.hour === "2026-12-18T02")).toEqual({ hour: "2026-12-18T02", roteiro: 1, kept: 1 });
    expect(o.byDestino[0]).toMatchObject({ destino: "urubici", roteiro: 2, acao: 1 });
    expect(o.rating).toEqual({ avg: 4.5, n: 2 });
    expect((await recentFeedback(db)).map((f) => f.nota)).toEqual([4, 5]);
  });
  it("insights: the week, the share that keeps the PDF, channel and peak hour", () => {
    const day = (d: number, roteiro: number, kept = 0) => ({ day: `2026-12-${String(d).padStart(2, "0")}`, acessos: 0, roteiro, kept, inicio: roteiro });
    const perDay = [day(14, 0), day(15, 2), day(16, 4), day(17, 0), day(18, 1), day(19, 3), day(20, 17), day(21, 27, 6)];
    const text = insights(perDay, { topVia: { via: "instagram", n: 30 }, topDest: { destino: "bombinhas", n: 20 }, peakHour: { h: 10, n: 9 }, total7: 54 }, (id) => (id === "bombinhas" ? "Bombinhas" : id)).map((i) => i.text);
    expect(text[0]).toBe("7 dias até hoje: 54 roteiros (semana anterior sem amostra para comparar).");
    expect(text).toContain("6 de 54 roteiros dos últimos 7 dias viraram PDF ou compartilhamento (11%). Abaixo da meta de 15%.");
    expect(text).toContain("Destino mais montado em 7 dias: Bombinhas (20 de 54).");
    expect(text.at(-1)).toContain("das 10h às 11h");
  });
  it("brDay is the Brasília calendar day", () => {
    expect(brDay(new Date("2026-12-22T02:59:00Z"))).toBe("2026-12-21");
    expect(brDay(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
    expect(brDay(new Date("2026-12-22T12:00:00Z"), 1)).toBe("2026-12-21");
  });
});

vi.restoreAllMocks();
