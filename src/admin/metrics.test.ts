import { describe, expect, it, vi } from "vitest";
import { addFeed, cityName, FEED_UPSERT } from "@/app/api/feed";
import { readEvent } from "@/app/api/evento/event";
import { MILESTONES, readPlaces, readSummary, recordStart, recordStep, recordTrip, recordTripAction, stepOf, SUMMARY_KEYS } from "@/app/api/evento/trips";
import { tripSummary } from "@/app/(pt)/(app)/_ui/track";
import { brDay } from "@/app/api/day";
import { bookingClicks, delta, guideStats, parseBookingDetail, stepFunnel, insights, listPeople, needsTrigger, listTrips, overview, tripsPerDay, p75, rate, recentFeedback, topPlaces, tripTotals, vitalTone, type TripTotals } from "./metrics";
import { parsePeriod } from "./period";
import { CONTENT_PAGES, contentPath } from "@/content/pages";
import { loadBell, markBellSeen, openBellItem } from "./notifications";
import { testD1 } from "./test-d1";

const NOW = new Date("2026-12-18T12:00:00Z");
const RID = "abcdef123456";
const VISITOR = "vvvvvv999999";
/** The whole retention window: every test trip is inside it. */
const ALL = { from: "2026-09-20", to: "2026-12-18" };
const recentTrips = (db: Parameters<typeof listTrips>[0]) => listTrips(db, ALL);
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
    expect(readEvent({ e: "roteiro", destino: "urubici", rid: RID, v: "visitor12345" }, h, "roteirosc.com.br")?.visitor).toBe("visitor12345");
    expect(readEvent({ e: "roteiro", destino: "urubici", rid: RID, v: "Visitor!" }, h, "roteirosc.com.br")?.visitor).toBeNull();
    // Funnel per person (23/12/2026): the PDF is a step, so it keeps the code; a booking click is not.
    expect(readEvent({ e: "pdf", destino: "urubici", rid: RID, v: "visitor12345" }, h, "roteirosc.com.br")?.visitor).toBe("visitor12345");
    expect(readEvent({ e: "reserva", destino: "urubici", rid: RID, v: "visitor12345" }, h, "roteirosc.com.br")?.visitor).toBeNull();
    // Since 23/12/2026 the form start carries it too (reach per person).
    expect(readEvent({ e: "inicio", destino: "urubici", v: "visitor12345" }, h, "roteirosc.com.br")?.visitor).toBe("visitor12345");
    expect(readEvent({ e: "quiz", destino: "urubici", v: "visitor12345" }, h, "roteirosc.com.br")?.visitor).toBeNull();
  });
});

describe("trips and the places ranking (real SQL)", () => {
  it("one row per itinerary; another version is a variation; places counted once", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: ["belvedere", "morro-da-igreja"] }, NOW);
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: { ...SUMMARY, versao: 2 }, places: ["belvedere"] }, NOW);
    const [t] = await recentTrips(db);
    expect(t).toMatchObject({ id: RID, destino: "urubici", created_hour: "2026-12-18T12", created_min: 0, versao: 2, versoes: 2, origem_uf: "pr", orcamento: "2-5k" });
    expect(await topPlaces(db, ALL)).toEqual([
      { destino: "urubici", place_id: "belvedere", roteiro: 1, pdf: 0 },
      { destino: "urubici", place_id: "morro-da-igreja", roteiro: 1, pdf: 0 },
    ]);
  });
  it("opening Personalizar stamps the trip once and counts per person (pedido #3)", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: [], visitor: VISITOR }, NOW);
    await recordTripAction(db, { rid: RID, event: "personalizar", destino: "urubici", places: [] }, NOW);
    await recordTripAction(db, { rid: RID, event: "personalizar", destino: "urubici", places: [] }, new Date(NOW.getTime() + 60_000));
    expect((await recentTrips(db))[0]).toMatchObject({ personalized_at: NOW.toISOString() });
    expect(await tripTotals(db, ALL)).toMatchObject({ personalized: 1, personalizedPessoas: 1 });
    expect((await listPeople(db, ALL))[0]).toMatchObject({ personalized: 1 });
    expect(readEvent({ e: "personalizar", destino: "urubici", rid: RID }, new Headers({ origin: "https://roteirosc.com.br" }), "roteirosc.com.br")).toMatchObject({ event: "personalizar", rid: RID });
  });
  it("only the first PDF counts; it also counts the places and rings the first-PDF milestone", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: ["belvedere"], visitor: VISITOR }, NOW);
    await recordTripAction(db, { rid: RID, event: "pdf", destino: "urubici", places: ["belvedere"] }, NOW);
    await recordTripAction(db, { rid: RID, event: "pdf", destino: "urubici", places: ["belvedere"] }, new Date(NOW.getTime() + 60_000));
    await recordTripAction(db, { rid: RID, event: "salvar", destino: "urubici", places: [] }, NOW);
    expect((await recentTrips(db))[0]).toMatchObject({ pdf_at: NOW.toISOString(), saved_at: NOW.toISOString(), shared_at: null });
    expect(await tripTotals(db, ALL)).toMatchObject({ roteiros: 1, pessoas: 1, pdf: 1, saved: 1, shared: 0, kept: 1, keptPessoas: 1, semCodigo: 0 });
    expect((await topPlaces(db, ALL))[0]).toMatchObject({ roteiro: 1, pdf: 1 });
    const titles = db.sql.prepare("SELECT title FROM admin_feed ORDER BY id").all().map((r) => (r as { title: string }).title);
    expect(titles).toEqual(["Primeiro roteiro registrado", "Primeiro PDF de Urubici"]);
  });
  it("counts itineraries per Brasília day (02h UTC is still yesterday there)", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, new Date("2026-12-18T02:30:00Z"));
    await recordTrip(db, { rid: "bbbbbb123456", destino: "urubici", via: "direto", summary: SUMMARY, places: [], visitor: VISITOR }, NOW);
    expect([...(await tripsPerDay(db, ALL))]).toEqual([
      ["2026-12-17", { roteiros: 1, pessoas: 0 }],
      ["2026-12-18", { roteiros: 1, pessoas: 1 }],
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
    const o = await overview(db, NOW, parsePeriod({}, NOW));
    expect(o.kpis.find((k) => k.key === "inicio")?.d.now).toBe(50);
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
  it("overview: people and trips, form reach, the hour chart of today against yesterday", async () => {
    const db = testD1();
    db.sql.exec(
      "INSERT INTO events (day, event, destino, via, n) VALUES ('2026-12-17', 'inicio', 'urubici', 'instagram', 10), ('2026-12-18', 'inicio', 'urubici', 'instagram', 4), ('2026-12-17', 'roteiro', 'urubici', 'instagram', 12)",
    );
    db.sql.exec("INSERT INTO clicks (day, detail, destino, n) VALUES ('2026-12-17', 'tempo-1-2', 'urubici', 3), ('2026-12-18', 'tempo-0-1', 'urubici', 2)");
    db.sql.exec("INSERT INTO feedback (created_at, destino, nota, via) VALUES ('2026-12-18T10:00:00Z', 'urubici', 5, 'tela'), ('2026-12-16T10:00:00Z', 'urubici', 4, 'pdf')");
    // Page loads = TTFB beacons; LCP of the same load must not count twice.
    db.sql.exec("INSERT INTO vitals (day, metric, page, device, upto, n) VALUES ('2026-12-17', 'TTFB', 'home', 'celular', 400, 5), ('2026-12-18', 'TTFB', 'home', 'celular', 200, 3), ('2026-12-18', 'LCP', 'home', 'celular', 2000, 6)");
    // Person A: two trips today (Bombinhas and Urubici) and one yesterday; person B: one today; one old trip without a code.
    const A = "aaaaaa111111";
    const B = "bbbbbb222222";
    await recordTrip(db, { rid: "t00000000001", destino: "urubici", via: "instagram", summary: SUMMARY, places: [], visitor: A }, new Date("2026-12-17T15:10:00Z"));
    await recordTrip(db, { rid: "t00000000002", destino: "urubici", via: "instagram", summary: SUMMARY, places: [], visitor: A }, new Date("2026-12-18T10:05:00Z"));
    await recordTrip(db, { rid: "t00000000003", destino: "bombinhas", via: "instagram", summary: { ...SUMMARY, criancas: 0 }, places: [], visitor: A }, new Date("2026-12-18T10:40:00Z"));
    await recordTrip(db, { rid: "t00000000004", destino: "urubici", via: "google", summary: SUMMARY, places: [], visitor: B }, NOW);
    await recordTrip(db, { rid: "t00000000005", destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, new Date("2026-12-17T12:00:00Z"));
    await recordTripAction(db, { rid: "t00000000002", event: "pdf", destino: "urubici", places: [] }, NOW);
    await recordTripAction(db, { rid: "t00000000003", event: "compartilhar", destino: "bombinhas", places: [] }, NOW);

    const today = await overview(db, NOW, parsePeriod({ periodo: "hoje" }, NOW));
    expect(today.hourly).toBe(true);
    expect(today.totals).toMatchObject({ roteiros: 3, pessoas: 2, kept: 2, keptPessoas: 1, voltaram: 0 });
    expect(today.prevTotals).toMatchObject({ roteiros: 2, pessoas: 1, semCodigo: 1 });
    // 24 hours of today (Brasília), the ones after 09h still empty; yesterday aligned hour by hour.
    expect(today.series).toHaveLength(24);
    expect(today.series[7]).toEqual({ key: "2026-12-18T10", roteiros: 2, pessoas: 1, kept: 2, keptPessoas: 1 });
    expect(today.series[9]).toMatchObject({ key: "2026-12-18T12", roteiros: 1, pessoas: 1 });
    expect(today.series[10]?.roteiros).toBeNull();
    expect(today.compare[9]).toMatchObject({ key: "2026-12-17T12", roteiros: 1 });
    expect(today.compare[12]).toMatchObject({ key: "2026-12-17T15", roteiros: 1 });
    expect(today.funnel).toMatchObject({ inicio: 4, form: 2, pessoas: 2, keptPessoas: 1 });
    expect(today.kpis.find((k) => k.key === "porPessoa")?.d.now).toBe(1.5);
    expect(today.kpis.find((k) => k.key === "acessos")?.d).toMatchObject({ now: 3, before: 5 });
    expect(today.rating).toEqual({ avg: 5, n: 1 });
    expect(today.now).toMatchObject({ roteiros: 3, pessoas: 2, kept: 2, acessos: 3, inicio: 4 });

    const week = await overview(db, NOW, parsePeriod({ periodo: "7d" }, NOW));
    expect(week.hourly).toBe(false);
    expect(week.series.map((p) => p.key).at(-1)).toBe("2026-12-18");
    expect(week.series.at(-2)).toMatchObject({ key: "2026-12-17", roteiros: 2, pessoas: 1 });
    // Person A came back on another day; the trip without a code counts as an itinerary, never as a person.
    expect(week.totals).toMatchObject({ roteiros: 5, pessoas: 2, semCodigo: 1, voltaram: 1 });
    expect(week.byVia[0]).toMatchObject({ via: "instagram", inicio: 14, pessoas: 1, roteiros: 3, keptPessoas: 1 });
    expect(week.byDestino[0]).toMatchObject({ destino: "urubici", pessoas: 2, roteiros: 4 });
    expect(week.profile.grupo).toEqual([
      { k: "Com crianças", n: 2 },
      { k: "Dois adultos", n: 1 },
    ]);
    // 2026-12-18 is a Friday (5); 10h UTC = 7h in Brasília.
    expect(week.heat[5]![7]).toBe(2);
    expect(week.traffic.at(-1)).toEqual({ day: "2026-12-18", acessos: 3, inicio: 4 });

    const urubici = await overview(db, NOW, parsePeriod({ periodo: "7d" }, NOW), { destino: "urubici" });
    expect(urubici.totals).toMatchObject({ roteiros: 4, pessoas: 2 });
  });
  it("insights: people against itineraries, who kept the PDF, who came back, channel and peak hour", () => {
    const t = (o: Partial<TripTotals>): TripTotals => ({ roteiros: 0, pessoas: 0, semCodigo: 0, kept: 0, keptPessoas: 0, pdf: 0, shared: 0, saved: 0, savedPessoas: 0, booked: 0, bookedPessoas: 0, personalized: 0, personalizedPessoas: 0, rated: 0, voltaram: 0, ...o });
    const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    heat[2]![10] = 9;
    heat[5]![21] = 3;
    const text = insights(t({ roteiros: 54, pessoas: 36, keptPessoas: 4, voltaram: 5 }), t({ pessoas: 30 }), { days: 28, heat, topVia: { via: "instagram", n: 20 }, topDest: { destino: "bombinhas", n: 12 } }, (id) => (id === "bombinhas" ? "Bombinhas" : id)).map((i) => i.text);
    expect(text[0]).toBe("54 roteiros de 36 pessoas: 1,5 por pessoa.");
    expect(text).toContain("Pessoas: +20% contra o período anterior (30).");
    expect(text).toContain("4 de 36 pessoas baixaram o PDF ou compartilharam (11%). Abaixo da meta de 15%.");
    expect(text).toContain("5 pessoas voltaram outro dia para montar de novo.");
    expect(text).toContain("Destino mais montado: Bombinhas (12 pessoas).");
    expect(text).toContain("Horário de pico: das 10h às 11h (9 roteiros).");
    expect(text.at(-1)).toBe("Dia da semana mais forte: terça (9 roteiros).");
    expect(insights(t({}), t({}), { days: 7 })).toEqual([]);
  });
  it("the list shows each trip's person and its place among that person's trips; people group them", async () => {
    const db = testD1();
    const A = "aaaaaa111111";
    await recordTrip(db, { rid: "t00000000001", destino: "urubici", via: "instagram", summary: SUMMARY, places: [], visitor: A }, new Date("2026-12-17T15:00:00Z"));
    await recordTrip(db, { rid: "t00000000002", destino: "bombinhas", via: "instagram", summary: SUMMARY, places: [], visitor: A }, NOW);
    await recordTrip(db, { rid: "t00000000003", destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, NOW);
    const list = await listTrips(db, ALL);
    expect(list.map((r) => [r.id, r.pessoa, r.person_pos, r.person_trips])).toEqual([
      ["t00000000003", "t00000000003", 1, 1],
      ["t00000000002", A, 2, 2],
      ["t00000000001", A, 1, 2],
    ]);
    // The position counts every stored trip of the person, also when a filter hides some.
    expect((await listTrips(db, { ...ALL, destino: "bombinhas" }))[0]).toMatchObject({ person_pos: 2, person_trips: 2 });
    expect((await listTrips(db, { ...ALL, person: A })).map((r) => r.id)).toEqual(["t00000000002", "t00000000001"]);
    const people = await listPeople(db, ALL);
    // Latest activity first; a tie (same hour) by code.
    expect(people.map((p) => [p.pessoa, p.coded, p.roteiros, p.dias, p.trips.length])).toEqual([
      [A, 1, 2, 2, 2],
      ["t00000000003", 0, 1, 1, 1],
    ]);
    expect((await tripTotals(db, { ...ALL, via: "instagram" })).pessoas).toBe(1);
    // The minute of the latest itinerary; unknown (null) for the ones made before the column.
    expect(people[0]!.last_min).toBe(Math.max(...people[0]!.trips.filter((t) => t.created_hour === people[0]!.last).map((t) => t.created_min!)));
    db.sql.exec("UPDATE trips SET created_min = NULL");
    expect((await listPeople(db, ALL))[0]!.last_min).toBeNull();
  });
  it("ratings count on their Brasília day, both the old rows (day only) and the new ones (instant)", async () => {
    const db = testD1();
    db.sql.exec(
      "INSERT INTO feedback (created_at, destino, nota, via) VALUES ('2026-12-17', 'urubici', 1, 'tela'), ('2026-12-18', 'urubici', 5, 'tela'), ('2026-12-18T02:59:00.000Z', 'urubici', 1, 'tela'), ('2026-12-18T03:00:00.000Z', 'urubici', 4, 'tela')",
    );
    const today = await overview(db, NOW, parsePeriod({ periodo: "hoje" }, NOW));
    expect(today.rating).toEqual({ avg: 4.5, n: 2 });
  });
  it("reach per person: people who opened the form and, of them, who built an itinerary in the period", async () => {
    const db = testD1();
    const A = "aaaaaa111111";
    const B = "bbbbbb222222";
    await recordStart(db, A, NOW);
    await recordStart(db, A, NOW);
    await recordStart(db, B, NOW);
    await recordStart(db, "bad", NOW);
    await recordTrip(db, { rid: "t00000000001", destino: "urubici", via: "direto", summary: SUMMARY, places: [], visitor: A }, NOW);
    const o = await overview(db, NOW, parsePeriod({ periodo: "hoje" }, NOW));
    expect(o.funnel).toMatchObject({ starters: 2, reached: 1 });
    expect((await overview(db, NOW, parsePeriod({ periodo: "hoje" }, NOW), { destino: "bombinhas" })).funnel).toMatchObject({ starters: 2, reached: 0 });
  });
  it("most-read guides: reading marks, itineraries that followed the guide, likes; the beacon keeps only a real guide", async () => {
    const db = testD1();
    const guide = contentPath(CONTENT_PAGES.find((p) => p.destino === "bombinhas")!);
    const other = contentPath(CONTENT_PAGES.find((p) => p.destino !== "bombinhas")!);
    db.sql.exec(
      `INSERT INTO guide_reads (day, path, kind, n) VALUES ('2026-12-18', '${guide}', 'visita', 40), ('2026-12-18', '${guide}', 'meio', 30), ('2026-12-18', '${guide}', 'fim', 22), ('2026-12-18', '${guide}', 'cta', 1), ('2026-12-17', '${other}', 'visita', 5), ('2026-11-01', '${other}', 'visita', 99)`,
    );
    db.sql.exec(`INSERT INTO guide_votes (day, path, kind, n) VALUES ('2026-12-18', '${guide}', 'like', 3)`);
    await recordTrip(db, { rid: "t00000000001", destino: "bombinhas", via: "direto", summary: SUMMARY, places: [], visitor: "aaaaaa111111", guide }, NOW);
    await recordTrip(db, { rid: "t00000000002", destino: "bombinhas", via: "direto", summary: SUMMARY, places: [], visitor: "aaaaaa111111", guide }, NOW);
    const week = parsePeriod({ periodo: "7d" }, NOW);
    const stats = await guideStats(db, week);
    expect(stats.map((g) => [g.path, g.visitas, g.fim, g.cta, g.roteiros, g.pessoas, g.curtidas])).toEqual([
      [guide, 40, 22, 1, 2, 1, 3],
      [other, 5, 0, 0, 0, 0, 0],
    ]);
    expect(needsTrigger(stats[0]!)).toBe(true);
    expect(needsTrigger(stats[1]!)).toBe(false);
    expect((await guideStats(db, week, { destino: "bombinhas" })).map((g) => g.path)).toEqual([guide]);
    const h = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
    expect(readEvent({ e: "roteiro", destino: "bombinhas", rid: RID, g: guide }, h, "roteirosc.com.br")?.guide).toBe(guide);
    expect(readEvent({ e: "roteiro", destino: "bombinhas", rid: RID, g: "/qualquer-coisa" }, h, "roteirosc.com.br")?.guide).toBeNull();
    expect(readEvent({ e: "pdf", destino: "bombinhas", rid: RID, g: guide }, h, "roteirosc.com.br")?.guide).toBeNull();
  });
  it("funnel per person: only the period's form starters, each step once per person, median seconds since the form", async () => {
    const db = testD1();
    const [A, B, C, D] = ["aaaaaa111111", "bbbbbb222222", "cccccc333333", "dddddd444444"];
    for (const v of [A, B, C]) await recordStart(db, v, NOW);
    await recordStep(db, "q1", A, 10, NOW);
    await recordStep(db, "q1", A, 50, NOW); // a second time the same day: the first stays
    await recordStep(db, "q1", B, 20, NOW);
    await recordStep(db, "roteiro", A, 100, NOW);
    await recordStep(db, "roteiro", B, 200, NOW);
    await recordStep(db, "roteiro", D, 5, NOW); // a shared link, no form in the period: out
    await recordStep(db, "pdf", A, null, NOW);
    await recordStep(db, "q1", "x'; DROP", 1, NOW);
    const rows = await stepFunnel(db, parsePeriod({ periodo: "7d" }, NOW));
    const by = Object.fromEntries(rows.map((r) => [r.step, r]));
    expect(rows[0]).toEqual({ step: "form", pessoas: 3, rate: 1, medianSecs: 0 });
    expect(by.q1).toMatchObject({ pessoas: 2, medianSecs: 15 });
    expect(by.q2).toMatchObject({ pessoas: 0, rate: 0, medianSecs: null });
    expect(by.roteiro).toMatchObject({ pessoas: 2, medianSecs: 150 });
    expect(by.pdf).toMatchObject({ pessoas: 1, medianSecs: null });
    expect(rows.map((r) => r.step)).toEqual(["form", "f-origem", "f-quem", "f-quando", "f-extras", "f-continuar", "q1", "q2", "q3", "q4", "q5", "q6", "q7", "sugestoes", "escolha", "roteiro", "pdf", "compartilhar"]);
    // Through the beacon: the step and its seconds come from readEvent.
    const h = new Headers({ origin: "https://roteirosc.com.br", "user-agent": "Mozilla/5.0" });
    expect(stepOf("quiz", "pergunta-4")).toBe("q4");
    expect(stepOf("quiz", "pergunta-7")).toBe("q7");
    expect(stepOf("dica", null)).toBeNull();
    expect(stepOf("formulario", "f-quem")).toBe("f-quem");
    expect(stepOf("formulario", "f-outro")).toBeNull();
    expect(readEvent({ e: "sugestoes", v: C, s: 61 }, h, "roteirosc.com.br")).toMatchObject({ step: "sugestoes", visitor: C, secs: 61 });
  });
  it("booking clicks by segment and company, partner or plain link, most clicked first", async () => {
    const db = testD1();
    db.sql.exec(
      "INSERT INTO clicks (day, detail, destino, n) VALUES ('2026-12-18', 'hospedagem-booking', 'bombinhas', 12), ('2026-12-17', 'hospedagem-booking-sem-lista', 'bombinhas', 8), ('2026-12-18', 'hospedagem-airbnb-sem', 'florianopolis', 5), ('2026-12-18', 'seguro-melhor-seguro', 'florianopolis', 2), ('2026-12-18', 'pergunta-1', 'florianopolis', 9), ('2026-11-01', 'voo-skyscanner', 'florianopolis', 40)",
    );
    const segs = await bookingClicks(db, parsePeriod({ periodo: "7d" }, NOW));
    expect(segs.map((s) => [s.kind, s.cliques])).toEqual([
      ["hospedagem", 25],
      ["seguro", 2],
    ]);
    expect(segs[0]!.programs).toEqual([
      { program: "booking", cliques: 20, parceiro: 12, semParceiro: 8, lista: 8 },
      { program: "airbnb", cliques: 5, parceiro: 0, semParceiro: 5, lista: 0 },
    ]);
    expect(segs[1]!.programs[0]).toMatchObject({ program: "melhor-seguro", parceiro: 2 });
    expect((await bookingClicks(db, parsePeriod({ periodo: "7d" }, NOW), { destino: "florianopolis" })).map((s) => s.cliques)).toEqual([5, 2]);
    expect(parseBookingDetail("passeio-ingresso-beto-carrero-sem")).toEqual({ kind: "passeio", program: "ingresso-beto-carrero", partner: false, where: null });
    expect(parseBookingDetail("tempo-1-2")).toBeNull();
  });
  it("keeps the minute the itinerary was made (the list shows 07:40, not 07h)", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: [] }, new Date("2026-12-18T10:40:05Z"));
    expect((await recentTrips(db))[0]).toMatchObject({ created_hour: "2026-12-18T10", created_min: 40 });
  });
  it("a visitor code that is not 12 [a-z0-9] is not stored", async () => {
    const db = testD1();
    await recordTrip(db, { rid: RID, destino: "urubici", via: "direto", summary: SUMMARY, places: [], visitor: "x'; DROP" }, NOW);
    expect((await recentTrips(db))[0]?.visitante).toBeNull();
  });
  it("brDay is the Brasília calendar day", () => {
    expect(brDay(new Date("2026-12-22T02:59:00Z"))).toBe("2026-12-21");
    expect(brDay(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
    expect(brDay(new Date("2026-12-22T12:00:00Z"), 1)).toBe("2026-12-21");
  });
});

vi.restoreAllMocks();
