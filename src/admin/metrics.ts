/**
 * What the admin panel reads from D1 for Métricas, Roteiros and Interações (docs/desenho-painel-admin.md, fase 2).
 * Pure helpers (rates, deltas, p75, insights) are exported for the tests; the queries take the D1 subset of store.ts.
 *
 * People (23/12/2026): a trip carries the browser's 30-day visitor code (migrations/0017_trip_visitor.sql). A person is
 * one distinct code. A trip without a code (from before it, or from a browser that blocks storage) is never a person: it is
 * counted apart (`semCodigo`), out of the people and of the per-person rates (26/12/2026).
 * Every screen shows both numbers: itineraries (each trip once) and people (each person once in the period).
 */
import { brDay } from "@/app/api/day";
import { hourRange, isHourly, periodDays, periodHours, previousPeriod, type Period } from "./period";
import type { D1Db } from "./store";
import { FORM_STEPS, type FormStep } from "@/app/api/evento/trips";

/** Brasília day `n` days before `now` (0 = today): every daily counter is written under that day (api/day.ts). */
const daysAgo = (now: Date, n: number) => brDay(now, n);
/** A trip's Brasília day and hour, from its UTC `created_hour` ("2026-12-21T13"). */
const TRIP_DAY = "substr(datetime(created_hour || ':00:00', '-3 hours'), 1, 10)";
/** The Brasília day of a rating: older rows hold the day itself, newer ones the UTC instant. */
const FEEDBACK_DAY = "CASE WHEN length(created_at) = 10 THEN created_at ELSE date(created_at, '-3 hours') END";
const TRIP_HOUR = "CAST(substr(datetime(created_hour || ':00:00', '-3 hours'), 12, 2) AS INTEGER)";
/** 0 = Sunday, in Brasília. */
const TRIP_WEEKDAY = "CAST(strftime('%w', datetime(created_hour || ':00:00', '-3 hours')) AS INTEGER)";
/** One person: the visitor code. A trip without one counts as an itinerary (semCodigo), never as a person. */
export const PERSON = "visitante";
/** One row per person in the lists: a trip without a code stands on its own there. */
const PERSON_ROW = "COALESCE(visitante, id)";
const KEPT = "(pdf_at IS NOT NULL OR shared_at IS NOT NULL)";

/** Phase 1 exit criteria (CLAUDE.md): ≥ 40% of starts reach the itinerary; 15–25% download or share. */
export const GOALS = { reach: 0.4, keep: 0.15 } as const;
/** Below this the panel says "n pequeno" instead of a percentage that swings 300%. */
export const SMALL_N = 30;

export type Delta = { now: number; before: number; pct: number | null; small: boolean };

export function delta(now: number, before: number, sample = now + before): Delta {
  return { now, before, pct: before > 0 ? Math.round(((now - before) / before) * 100) : null, small: sample < SMALL_N };
}

export const rate = (part: number, whole: number) => (whole > 0 ? part / whole : null);

/** p75 from a daily histogram (vitals: `upto` = bucket upper bound). */
export function p75(buckets: { upto: number; n: number }[]): number | null {
  const sorted = [...buckets].sort((a, b) => a.upto - b.upto);
  const total = sorted.reduce((s, b) => s + b.n, 0);
  if (!total) return null;
  let acc = 0;
  for (const b of sorted) {
    acc += b.n;
    if (acc >= total * 0.75) return b.upto;
  }
  return sorted.at(-1)!.upto;
}

/** Google's "good" / "needs improvement" thresholds; the site's own targets are stricter (CLAUDE.md). */
export const VITALS_LIMITS: Record<string, [number, number]> = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25] };
export const vitalTone = (metric: string, v: number | null) => {
  const lim = VITALS_LIMITS[metric];
  if (v === null || !lim) return "cinza";
  return v <= lim[0] ? "verde" : v <= lim[1] ? "amarelo" : "vermelho";
};

type Row = Record<string, unknown>;
const all = async <T = Row>(db: D1Db, sql: string, ...args: unknown[]) =>
  (
    await db
      .prepare(sql)
      .bind(...args)
      .all<T>()
  ).results;
const one = async <T>(db: D1Db, sql: string, ...args: unknown[]) =>
  db
    .prepare(sql)
    .bind(...args)
    .first<T>();

/** What narrows the trips: the period (Brasília days) and, optionally, destination, channel, one person, what was done with it. */
export type TripFilter = { from: string; to: string; destino?: string; via?: string; person?: string; kept?: boolean; booked?: boolean; swapped?: boolean; rated?: boolean };

/** Trips where a stop was swapped: only the journey records it (since 24/12/2026), by the visitor index. */
const swappedSql = (trips: string) => `EXISTS (SELECT 1 FROM journey_events e WHERE e.visitor = ${trips}.visitante AND e.rid = ${trips}.id AND e.kind = 'troca')`;

/** The WHERE of a TripFilter, with plain `?` placeholders (the period by `created_hour`, which is indexed). */
export function tripWhere(f: TripFilter, alias = ""): { sql: string; args: unknown[] } {
  const a = alias ? `${alias}.` : "";
  const [start, end] = hourRange(f);
  const c = [`${a}created_hour >= ?`, `${a}created_hour < ?`];
  const args: unknown[] = [start, end];
  if (f.destino) {
    c.push(`${a}destino = ?`);
    args.push(f.destino);
  }
  if (f.via) {
    c.push(`${a}via = ?`);
    args.push(f.via);
  }
  if (f.person) {
    c.push(`COALESCE(${a}visitante, ${a}id) = ?`);
    args.push(f.person);
  }
  if (f.kept) c.push(`(${a}pdf_at IS NOT NULL OR ${a}shared_at IS NOT NULL)`);
  if (f.booked) c.push(`${a}booked_at IS NOT NULL`);
  if (f.rated) c.push(`${a}rating IS NOT NULL`);
  if (f.swapped) c.push(swappedSql(alias || "trips"));
  return { sql: c.join(" AND "), args };
}

/** Totals of a set of trips. `kept`: PDF or share; `*Pessoas`: people with at least one such trip. */
export type TripTotals = {
  roteiros: number;
  pessoas: number;
  /** Itineraries without a visitor code (before 23/12/2026, or storage blocked): in `roteiros`, never in people. */
  semCodigo: number;
  kept: number;
  keptPessoas: number;
  pdf: number;
  shared: number;
  saved: number;
  savedPessoas: number;
  booked: number;
  bookedPessoas: number;
  /** Itineraries and people that opened Personalizar at least once (since 24/12/2026). */
  personalized: number;
  personalizedPessoas: number;
  rated: number;
  /** People with itineraries on two or more days of the period: they came back. */
  voltaram: number;
};

/** Itineraries per person, only over the ones with a code; null without people. */
export const perPerson = (t: Pick<TripTotals, "roteiros" | "semCodigo" | "pessoas">) => (t.pessoas ? (t.roteiros - t.semCodigo) / t.pessoas : null);

const TOTALS_SQL = `SELECT COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas, COUNT(*) - COUNT(visitante) AS semCodigo, COALESCE(SUM(${KEPT}), 0) AS kept,
  COUNT(DISTINCT CASE WHEN ${KEPT} THEN ${PERSON} END) AS keptPessoas, COUNT(pdf_at) AS pdf, COUNT(shared_at) AS shared,
  COUNT(saved_at) AS saved, COUNT(DISTINCT CASE WHEN saved_at IS NOT NULL THEN ${PERSON} END) AS savedPessoas, COUNT(booked_at) AS booked, COUNT(DISTINCT CASE WHEN booked_at IS NOT NULL THEN ${PERSON} END) AS bookedPessoas,
  COUNT(personalized_at) AS personalized, COUNT(DISTINCT CASE WHEN personalized_at IS NOT NULL THEN ${PERSON} END) AS personalizedPessoas,
  COUNT(rating) AS rated FROM trips WHERE `;

export async function tripTotals(db: D1Db, f: TripFilter): Promise<TripTotals> {
  const w = tripWhere(f);
  const t = await one<Omit<TripTotals, "voltaram">>(db, TOTALS_SQL + w.sql, ...w.args);
  const back = await one<{ n: number }>(db, `SELECT COUNT(*) AS n FROM (SELECT ${PERSON} AS p FROM trips WHERE ${w.sql} AND visitante IS NOT NULL GROUP BY p HAVING COUNT(DISTINCT ${TRIP_DAY}) > 1)`, ...w.args);
  return { roteiros: 0, pessoas: 0, semCodigo: 0, kept: 0, keptPessoas: 0, pdf: 0, shared: 0, saved: 0, savedPessoas: 0, booked: 0, bookedPessoas: 0, personalized: 0, personalizedPessoas: 0, rated: 0, ...t, voltaram: back?.n ?? 0 };
}

/** One point of the chart: an hour ("2026-12-21T13", UTC) or a Brasília day. Null: still to come (later today). */
export type SeriesPoint = { key: string; roteiros: number | null; pessoas: number | null; kept: number | null; keptPessoas: number | null };

async function tripSeries(db: D1Db, f: TripFilter, hourly: boolean): Promise<Map<string, Omit<SeriesPoint, "key">>> {
  const w = tripWhere(f);
  const bucket = hourly ? "created_hour" : TRIP_DAY;
  const rows = await all<{ k: string; roteiros: number; pessoas: number; kept: number; keptPessoas: number }>(
    db,
    `SELECT ${bucket} AS k, COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas, COALESCE(SUM(${KEPT}), 0) AS kept, COUNT(DISTINCT CASE WHEN ${KEPT} THEN ${PERSON} END) AS keptPessoas FROM trips WHERE ${w.sql} GROUP BY k`,
    ...w.args,
  );
  return new Map(rows.map(({ k, ...r }) => [k, r]));
}

/** The keys of the chart: every hour (up to 2 days) or every day of the period. Later hours of today are null. */
export function seriesKeys(p: Period, now: Date): { keys: string[]; open: Set<string> } {
  if (!isHourly(p)) return { keys: periodDays(p), open: new Set() };
  const keys = periodHours(p, new Date("9999-01-01T00:00:00Z"));
  const done = new Set(periodHours(p, now));
  return { keys, open: new Set(keys.filter((k) => !done.has(k))) };
}

const fill = (keys: string[], open: Set<string>, rows: Map<string, Omit<SeriesPoint, "key">>): SeriesPoint[] =>
  keys.map((key) => (open.has(key) ? { key, roteiros: null, pessoas: null, kept: null, keptPessoas: null } : { key, roteiros: 0, pessoas: 0, kept: 0, keptPessoas: 0, ...rows.get(key) }));

export type Insight = { icon: "chart" | "star" | "clock" | "share" | "pin" | "file" | "users"; text: string };
export type Kpi = { key: string; label: string; d: Delta; decimal?: boolean; note?: string };
/** Share of people per option (dias, grupo, orçamento...). A person who built two options counts in both. */
export type Dist = { k: string; n: number }[];

export type Overview = {
  period: Period;
  previous: Period;
  hourly: boolean;
  destino?: string;
  /** First trip with a visitor code (people are exact from there). */
  sinceVisitor: string | null;
  sinceTrips: string | null;
  lastEventDay: string | null;
  /** So far today (Brasília), whatever the filter: the live line on top. */
  now: { acessos: number; inicio: number; roteiros: number; pessoas: number; kept: number; yesterdaySameHour: number };
  totals: TripTotals;
  prevTotals: TripTotals;
  /** The chart, oldest first, and the previous period aligned point by point. */
  series: SeriesPoint[];
  compare: SeriesPoint[];
  /** Page loads and form starts per Brasília day (daily counters only: no hours). */
  traffic: { day: string; acessos: number; inicio: number }[];
  kpis: Kpi[];
  /** `form`: itineraries from a form opened in the same tab (the first "tempo-*"), so `form / inicio` ≤ 100%. */
  /**
   * `starters`: people who opened the form in the period (visitor code, since 23/12/2026); `reached`: those of them with
   * an itinerary in the period. Starts are not per destination, so with a destination filter reached counts trips there.
   */
  funnel: { inicio: number; form: number; starters: number; reached: number; pessoas: number; keptPessoas: number; roteiros: number; kept: number };
  /** Trips per Brasília weekday (0 = Sunday) × hour. */
  heat: number[][];
  insights: Insight[];
  byVia: { via: string; inicio: number; roteiros: number; pessoas: number; keptPessoas: number }[];
  byDestino: { destino: string; roteiros: number; pessoas: number; keptPessoas: number }[];
  profile: { dias: Dist; grupo: Dist; orcamento: Dist; origem: Dist; mes: Dist; ocasiao: Dist };
  vitals: { metric: string; p75: number | null; tone: string }[];
  rating: { avg: number | null; n: number };
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const dec = (v: number) => v.toFixed(1).replace(".", ",");

/**
 * Plain-language notes under the chart, computed (never written by hand) for the period: people against itineraries,
 * the change against the period before, who keeps the PDF, who came back, and where and when itineraries come from.
 * A note that needs a sample says so instead of a percentage that swings.
 */
export function insights(
  t: TripTotals,
  prev: TripTotals,
  extra: { days: number; topVia?: { via: string; n: number }; topDest?: { destino: string; n: number }; heat?: number[][] },
  destName: (id: string) => string = (id) => id,
): Insight[] {
  const out: Insight[] = [];
  if (!t.roteiros) return out;
  const per = t.pessoas ? t.roteiros / t.pessoas : 0;
  out.push({ icon: "users", text: `${plural(t.roteiros, "roteiro", "roteiros")} de ${plural(t.pessoas, "pessoa", "pessoas")}: ${dec(per)} por pessoa.` });
  if (prev.pessoas >= 10) {
    const pct = Math.round(((t.pessoas - prev.pessoas) / prev.pessoas) * 100);
    out.push({ icon: "chart", text: `Pessoas: ${pct >= 0 ? "+" : "−"}${Math.abs(pct)}% contra o período anterior (${prev.pessoas}).` });
  }
  const share = Math.round((t.keptPessoas / Math.max(1, t.pessoas)) * 100);
  const note = t.pessoas < SMALL_N ? " Amostra pequena." : share >= GOALS.keep * 100 ? " Dentro da meta de 15%." : " Abaixo da meta de 15%.";
  out.push({ icon: "file", text: `${t.keptPessoas} de ${plural(t.pessoas, "pessoa", "pessoas")} baixaram o PDF ou compartilharam (${share}%).${note}` });
  if (t.voltaram) out.push({ icon: "users", text: `${plural(t.voltaram, "pessoa voltou", "pessoas voltaram")} outro dia para montar de novo.` });
  if (extra.topVia) out.push({ icon: "share", text: `Canal que mais trouxe gente: ${extra.topVia.via} (${extra.topVia.n} de ${t.pessoas}).` });
  if (extra.topDest) out.push({ icon: "pin", text: `Destino mais montado: ${destName(extra.topDest.destino)} (${plural(extra.topDest.n, "pessoa", "pessoas")}).` });
  if (extra.heat && t.roteiros >= 10) {
    const byHour = Array.from({ length: 24 }, (_, h) => extra.heat!.reduce((a, row) => a + (row[h] ?? 0), 0));
    const h = byHour.indexOf(Math.max(...byHour));
    out.push({ icon: "clock", text: `Horário de pico: das ${h}h às ${h + 1}h (${plural(byHour[h]!, "roteiro", "roteiros")}).` });
    if (extra.days >= 14) {
      const byDay = extra.heat.map((row) => row.reduce((a, n) => a + n, 0));
      const d = byDay.indexOf(Math.max(...byDay));
      out.push({ icon: "clock", text: `Dia da semana mais forte: ${WEEKDAYS[d]} (${plural(byDay[d]!, "roteiro", "roteiros")}).` });
    }
  }
  return out;
}

/** People per option. `expr` is one of the fixed SQL expressions below (never user input). */
async function dist(db: D1Db, f: TripFilter, expr: string, limit = 8): Promise<Dist> {
  const w = tripWhere(f);
  const rows = await all<{ k: string | null; n: number }>(db, `SELECT ${expr} AS k, COUNT(DISTINCT ${PERSON}) AS n FROM trips WHERE ${w.sql} GROUP BY k HAVING n > 0 ORDER BY n DESC, k LIMIT ${limit}`, ...w.args);
  return rows.map((r) => ({ k: r.k ?? "-", n: r.n }));
}

const DIAS_EXPR =
  "CASE WHEN dias IS NULL THEN NULL WHEN dias <= 2 THEN '1–2 dias' WHEN dias <= 4 THEN '3–4 dias' WHEN dias <= 6 THEN '5–6 dias' WHEN dias <= 9 THEN '7–9 dias' ELSE '10 dias ou mais' END";
const GRUPO_EXPR = "CASE WHEN criancas > 0 THEN 'Com crianças' WHEN adultos = 1 THEN 'Uma pessoa' WHEN adultos = 2 THEN 'Dois adultos' WHEN adultos > 2 THEN 'Grupo de adultos' ELSE NULL END";

/**
 * Everything of the Métricas screen for a period (and, optionally, one destination). Live: a period that ends today
 * follows the day as it happens; the hour chart leaves the hours still to come empty.
 */
export async function overview(db: D1Db, now: Date, period: Period, opts: { destino?: string; destName?: (id: string) => string } = {}): Promise<Overview> {
  const prevPeriod = previousPeriod(period);
  const hourly = isHourly(period);
  const destino = opts.destino;
  const f: TripFilter = { from: period.from, to: period.to, ...(destino ? { destino } : {}) };
  const pf: TripFilter = { ...f, from: prevPeriod.from, to: prevPeriod.to };
  const dWhere = destino ? " AND destino = ?" : "";
  const dArgs = destino ? [destino] : [];

  const [totals, prevTotals, cur, prev] = await Promise.all([tripTotals(db, f), tripTotals(db, pf), tripSeries(db, f, hourly), tripSeries(db, pf, hourly)]);
  const { keys, open } = seriesKeys(period, now);
  const prevKeys = seriesKeys(prevPeriod, now).keys;
  const series = fill(keys, open, cur);
  const compare = fill(prevKeys, new Set(), prev);

  // Daily counters (events, clicks, vitals) for both periods at once: [prev.from, period.to].
  const ev = await all<{ event: string; cur: number; prev: number }>(
    db,
    `SELECT event, SUM(CASE WHEN day >= ? THEN n ELSE 0 END) AS cur, SUM(CASE WHEN day < ? THEN n ELSE 0 END) AS prev FROM events WHERE day >= ? AND day <= ?${dWhere} GROUP BY event`,
    period.from,
    period.from,
    prevPeriod.from,
    period.to,
    ...dArgs,
  );
  const e = (name: string) => ev.find((r) => r.event === name) ?? { cur: 0, prev: 0 };
  const loads = await all<{ day: string; n: number }>(db, "SELECT day, SUM(n) AS n FROM vitals WHERE metric = 'TTFB' AND day >= ? AND day <= ? GROUP BY day", prevPeriod.from, period.to);
  const sumLoads = (from: string, to: string) => loads.filter((r) => r.day >= from && r.day <= to).reduce((a, r) => a + r.n, 0);
  const starts = await all<{ day: string; n: number }>(
    db,
    `SELECT day, SUM(n) AS n FROM events WHERE event = 'inicio' AND day >= ? AND day <= ?${dWhere} GROUP BY day`,
    period.from,
    period.to,
    ...dArgs,
  );
  const traffic = periodDays(period).map((day) => ({ day, acessos: loads.find((r) => r.day === day)?.n ?? 0, inicio: starts.find((r) => r.day === day)?.n ?? 0 }));
  const form = await one<{ n: number | null }>(db, `SELECT SUM(n) AS n FROM clicks WHERE detail LIKE 'tempo-%' AND day >= ? AND day <= ?${dWhere}`, period.from, period.to, ...dArgs);
  const [hFrom, hTo] = hourRange(period);
  const reach = await one<{ starters: number; reached: number }>(
    db,
    `SELECT COUNT(DISTINCT s.visitante) AS starters, COUNT(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM trips t WHERE t.visitante = s.visitante AND t.created_hour >= ? AND t.created_hour < ?${destino ? " AND t.destino = ?" : ""}) THEN s.visitante END) AS reached FROM starts s WHERE s.day >= ? AND s.day <= ?`,
    hFrom,
    hTo,
    ...dArgs,
    period.from,
    period.to,
  );
  const likes = await one<{ cur: number | null; prev: number | null }>(
    db,
    "SELECT SUM(CASE WHEN day >= ? THEN n ELSE 0 END) AS cur, SUM(CASE WHEN day < ? THEN n ELSE 0 END) AS prev FROM guide_votes WHERE kind = 'like' AND day >= ? AND day <= ?",
    period.from,
    period.from,
    prevPeriod.from,
    period.to,
  );
  const fb = await one<{ avg: number | null; n: number }>(db, `SELECT AVG(nota) AS avg, COUNT(*) AS n FROM feedback WHERE ${FEEDBACK_DAY} >= ? AND ${FEEDBACK_DAY} <= ?${dWhere}`, period.from, period.to, ...dArgs);

  const per = (t: TripTotals) => perPerson(t) ?? 0;
  const kpis: Kpi[] = [
    { key: "acessos", label: "Acessos", d: delta(sumLoads(period.from, period.to), sumLoads(prevPeriod.from, prevPeriod.to)), ...(destino ? { note: "todo o site" } : {}) },
    { key: "inicio", label: "Inícios", d: delta(e("inicio").cur, e("inicio").prev) },
    { key: "roteiros", label: "Roteiros", d: delta(totals.roteiros, prevTotals.roteiros) },
    { key: "pessoas", label: "Pessoas", d: delta(totals.pessoas, prevTotals.pessoas) },
    { key: "porPessoa", label: "Roteiros por pessoa", d: { ...delta(Math.round(per(totals) * 10) / 10, Math.round(per(prevTotals) * 10) / 10, totals.pessoas + prevTotals.pessoas) }, decimal: true },
    { key: "keptPessoas", label: "Pessoas com PDF ou compart.", d: delta(totals.keptPessoas, prevTotals.keptPessoas) },
    { key: "bookedPessoas", label: "Pessoas que clicaram em reserva", d: delta(totals.bookedPessoas, prevTotals.bookedPessoas) },
    { key: "personalizedPessoas", label: "Pessoas que abriram o Personalizar", d: delta(totals.personalizedPessoas, prevTotals.personalizedPessoas) },
    { key: "salvar", label: "Salvaram", d: delta(totals.saved, prevTotals.saved) },
    { key: "curtidas", label: "Curtidas em guias", d: delta(likes?.cur ?? 0, likes?.prev ?? 0) },
  ];

  const w = tripWhere(f);
  const heatRows = await all<{ wd: number; h: number; n: number }>(db, `SELECT ${TRIP_WEEKDAY} AS wd, ${TRIP_HOUR} AS h, COUNT(*) AS n FROM trips WHERE ${w.sql} GROUP BY wd, h`, ...w.args);
  const heat = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const r of heatRows) heat[r.wd]![r.h] = r.n;

  const viaTrips = await all<{ via: string; roteiros: number; pessoas: number; keptPessoas: number }>(
    db,
    `SELECT via, COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas, COUNT(DISTINCT CASE WHEN ${KEPT} THEN ${PERSON} END) AS keptPessoas FROM trips WHERE ${w.sql} GROUP BY via`,
    ...w.args,
  );
  const viaStarts = await all<{ via: string; n: number }>(
    db,
    `SELECT via, SUM(n) AS n FROM events WHERE event = 'inicio' AND day >= ? AND day <= ?${dWhere} GROUP BY via`,
    period.from,
    period.to,
    ...dArgs,
  );
  const vias = new Set([...viaTrips.map((r) => r.via), ...viaStarts.map((r) => r.via)]);
  const byVia = [...vias]
    .map((via) => {
      const t = viaTrips.find((r) => r.via === via);
      return { via, inicio: viaStarts.find((r) => r.via === via)?.n ?? 0, roteiros: t?.roteiros ?? 0, pessoas: t?.pessoas ?? 0, keptPessoas: t?.keptPessoas ?? 0 };
    })
    .sort((a, b) => b.pessoas - a.pessoas || b.inicio - a.inicio)
    .slice(0, 12);
  const byDestino = await all<{ destino: string; roteiros: number; pessoas: number; keptPessoas: number }>(
    db,
    `SELECT destino, COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas, COUNT(DISTINCT CASE WHEN ${KEPT} THEN ${PERSON} END) AS keptPessoas FROM trips WHERE ${w.sql} GROUP BY destino ORDER BY pessoas DESC, roteiros DESC`,
    ...w.args,
  );
  const [dias, grupo, orcamento, origem, mes, ocasiao] = await Promise.all([
    dist(db, f, DIAS_EXPR),
    dist(db, f, GRUPO_EXPR),
    dist(db, f, "orcamento"),
    dist(db, f, "origem_uf", 6),
    dist(db, f, "mes", 12),
    dist(db, f, "ocasiao"),
  ]);

  const vit = await all<{ metric: string; upto: number; n: number }>(
    db,
    "SELECT metric, upto, SUM(n) AS n FROM vitals WHERE day >= ? AND day <= ? AND metric IN ('LCP', 'INP', 'CLS') GROUP BY metric, upto",
    period.from,
    period.to,
  );
  const vitals = ["LCP", "INP", "CLS"].map((metric) => {
    const v = p75(vit.filter((r) => r.metric === metric));
    return { metric, p75: v, tone: vitalTone(metric, v) };
  });

  // The live line: today so far, whatever the filter.
  const today = daysAgo(now, 0);
  const todayF: TripFilter = { from: today, to: today };
  const todayT = await one<{ roteiros: number; pessoas: number; kept: number }>(
    db,
    `SELECT COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas, COALESCE(SUM(${KEPT}), 0) AS kept FROM trips WHERE ${tripWhere(todayF).sql}`,
    ...tripWhere(todayF).args,
  );
  const brHour = Number(new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(11, 13));
  const ySame = await one<{ n: number }>(db, `SELECT COUNT(*) AS n FROM trips WHERE ${TRIP_DAY} = ? AND ${TRIP_HOUR} <= ?`, daysAgo(now, 1), brHour);
  const todayEv = await one<{ inicio: number | null }>(db, "SELECT SUM(n) AS inicio FROM events WHERE event = 'inicio' AND day = ?", today);
  const todayLoads = await one<{ n: number | null }>(db, "SELECT SUM(n) AS n FROM vitals WHERE metric = 'TTFB' AND day = ?", today);

  const sinceVisitor = await one<{ h: string | null }>(db, "SELECT MIN(created_hour) AS h FROM trips WHERE visitante IS NOT NULL");
  const since = await one<{ h: string | null }>(db, "SELECT MIN(created_hour) AS h FROM trips");
  const last = await one<{ d: string | null }>(db, "SELECT MAX(day) AS d FROM events");
  const topVia = [...byVia].filter((v) => v.pessoas > 0).sort((a, b) => b.pessoas - a.pessoas)[0];
  const topDest = byDestino[0];

  return {
    period,
    previous: prevPeriod,
    hourly,
    ...(destino ? { destino } : {}),
    sinceVisitor: sinceVisitor?.h ?? null,
    sinceTrips: since?.h ?? null,
    lastEventDay: last?.d ?? null,
    now: { acessos: todayLoads?.n ?? 0, inicio: todayEv?.inicio ?? 0, roteiros: todayT?.roteiros ?? 0, pessoas: todayT?.pessoas ?? 0, kept: todayT?.kept ?? 0, yesterdaySameHour: ySame?.n ?? 0 },
    totals,
    prevTotals,
    series,
    compare,
    traffic,
    kpis,
    funnel: {
      inicio: e("inicio").cur,
      form: form?.n ?? 0,
      starters: reach?.starters ?? 0,
      reached: reach?.reached ?? 0,
      pessoas: totals.pessoas,
      keptPessoas: totals.keptPessoas,
      roteiros: totals.roteiros,
      kept: totals.kept,
    },
    heat,
    insights: insights(
      totals,
      prevTotals,
      { days: period.days, heat, ...(topVia ? { topVia: { via: topVia.via, n: topVia.pessoas } } : {}), ...(topDest ? { topDest: { destino: topDest.destino, n: topDest.pessoas } } : {}) },
      opts.destName,
    ),
    byVia,
    byDestino,
    profile: { dias, grupo, orcamento, origem, mes, ocasiao },
    vitals,
    rating: { avg: fb?.avg ?? null, n: fb?.n ?? 0 },
  };
}

/** One guide or place page in the period: reading (guide_reads), itineraries that followed it in the tab, likes. */
export type GuideStat = { path: string; visitas: number; meio: number; fim: number; cta: number; roteiros: number; pessoas: number; curtidas: number };

/** Below this many visits a guide's reading and click rates are not judged (no "gatilho?" flag). */
export const GUIDE_MIN_VISITS = 20;

/**
 * A guide worth a new trigger to the planner: read to the end by at least half its visitors, but at most 1 in 20 clicks
 * to build an itinerary. Only with GUIDE_MIN_VISITS visits.
 */
export const needsTrigger = (g: Pick<GuideStat, "visitas" | "fim" | "cta">) => g.visitas >= GUIDE_MIN_VISITS && g.fim / g.visitas >= 0.5 && g.cta / g.visitas <= 0.05;

/** Most-read guides in the period (and destination), by visits, with what followed them. */
export async function guideStats(db: D1Db, period: Pick<Period, "from" | "to">, opts: { destino?: string; limit?: number } = {}): Promise<GuideStat[]> {
  const like = opts.destino ? ` AND (path = ? OR path LIKE ?)` : "";
  const likeArg = opts.destino ? [`/destinos/${opts.destino}`, `/destinos/${opts.destino}/%`] : [];
  const reads = await all<{ path: string; visitas: number; meio: number; fim: number; cta: number }>(
    db,
    `SELECT path, SUM(CASE WHEN kind = 'visita' THEN n ELSE 0 END) AS visitas, SUM(CASE WHEN kind = 'meio' THEN n ELSE 0 END) AS meio, SUM(CASE WHEN kind = 'fim' THEN n ELSE 0 END) AS fim, SUM(CASE WHEN kind = 'cta' THEN n ELSE 0 END) AS cta FROM guide_reads WHERE day >= ? AND day <= ?${like} GROUP BY path`,
    period.from,
    period.to,
    ...likeArg,
  );
  const w = tripWhere({ from: period.from, to: period.to });
  const trips = await all<{ path: string; roteiros: number; pessoas: number }>(
    db,
    `SELECT guia AS path, COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas FROM trips WHERE ${w.sql} AND guia IS NOT NULL${opts.destino ? " AND (guia = ? OR guia LIKE ?)" : ""} GROUP BY guia`,
    ...w.args,
    ...likeArg,
  );
  const likes = await all<{ path: string; n: number }>(db, `SELECT path, SUM(n) AS n FROM guide_votes WHERE kind = 'like' AND day >= ? AND day <= ?${like} GROUP BY path`, period.from, period.to, ...likeArg);
  const paths = new Set([...reads.map((r) => r.path), ...trips.map((r) => r.path)]);
  return [...paths]
    .map((path) => {
      const r = reads.find((x) => x.path === path);
      const t = trips.find((x) => x.path === path);
      return { path, visitas: r?.visitas ?? 0, meio: r?.meio ?? 0, fim: r?.fim ?? 0, cta: r?.cta ?? 0, roteiros: t?.roteiros ?? 0, pessoas: t?.pessoas ?? 0, curtidas: likes.find((x) => x.path === path)?.n ?? 0 };
    })
    .sort((a, b) => b.visitas - a.visitas || b.roteiros - a.roteiros || a.path.localeCompare(b.path))
    .slice(0, opts.limit ?? 20);
}

/** One step of the funnel per person: how many of the period's form starters reached it, and their median time. */
export type StepRow = { step: "form" | FormStep; pessoas: number; rate: number | null; medianSecs: number | null };

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const v = [...xs].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m]! : Math.round((v[m - 1]! + v[m]!) / 2);
};

/**
 * Funnel per person (23/12/2026, migrations/0021_form_steps.sql): of the people who opened the form in the period
 * (starts), how many reached each step, so no step goes past 100%; with the median seconds since the form, where the
 * jump between two steps shows where people stall. Shared links (no form) stay out. All destinations: the steps carry none.
 */
export async function stepFunnel(db: D1Db, period: Pick<Period, "from" | "to">): Promise<StepRow[]> {
  const starters = (await one<{ n: number }>(db, "SELECT COUNT(DISTINCT visitante) AS n FROM starts WHERE day >= ? AND day <= ?", period.from, period.to))?.n ?? 0;
  const rows = await all<{ step: FormStep; visitante: string; secs: number | null }>(
    db,
    "SELECT step, visitante, MIN(secs) AS secs FROM steps WHERE day >= ? AND day <= ? AND visitante IN (SELECT visitante FROM starts WHERE day >= ? AND day <= ?) GROUP BY step, visitante",
    period.from,
    period.to,
    period.from,
    period.to,
  );
  const rate = (n: number) => (starters ? n / starters : null);
  return [
    { step: "form" as const, pessoas: starters, rate: rate(starters), medianSecs: starters ? 0 : null },
    ...FORM_STEPS.map((step) => {
      const of = rows.filter((r) => r.step === step);
      return { step, pessoas: of.length, rate: rate(of.length), medianSecs: median(of.flatMap((r) => (r.secs === null ? [] : [r.secs]))) };
    }),
  ];
}

/** "reserva" clicks (track.ts OfferLink): "<segment>-<program>[-sem][-lista]". */
export const BOOKING_KINDS = ["hospedagem", "voo", "onibus", "carro", "passeio", "seguro", "esim"] as const;
export type BookingKind = (typeof BOOKING_KINDS)[number];
export type BookingProgram = { program: string; cliques: number; parceiro: number; semParceiro: number; lista: number };
export type BookingSegment = { kind: BookingKind; cliques: number; programs: BookingProgram[] };

export type TicketRow = { place: string; cliques: number; bySource: Record<string, number> };

/** Taps on ticket links in the period (ticket_clicks), by sight and by where the tap was, most tapped first. */
export async function ticketClicks(db: D1Db, period: Pick<Period, "from" | "to">): Promise<TicketRow[]> {
  const rows = await all<{ place: string; source: string; n: number }>(
    db,
    "SELECT place, source, SUM(n) AS n FROM ticket_clicks WHERE day >= ? AND day <= ? GROUP BY place, source",
    period.from,
    period.to,
  );
  const byPlace = new Map<string, TicketRow>();
  for (const r of rows) {
    const row = byPlace.get(r.place) ?? { place: r.place, cliques: 0, bySource: {} };
    row.cliques += r.n;
    row.bySource[r.source] = r.n;
    byPlace.set(r.place, row);
  }
  return [...byPlace.values()].sort((a, b) => b.cliques - a.cliques || a.place.localeCompare(b.place));
}

/** Splits a click detail; null for anything that is not a booking click. */
export function parseBookingDetail(detail: string): { kind: BookingKind; program: string; partner: boolean; where: "lista" | null } | null {
  const m = detail.match(/^([a-z]+)-([a-z0-9-]+?)(-sem)?(-lista)?$/);
  if (!m || !(BOOKING_KINDS as readonly string[]).includes(m[1]!)) return null;
  return { kind: m[1] as BookingKind, program: m[2]!, partner: !m[3], where: m[4] ? "lista" : null };
}

/** Booking clicks in the period by segment, then by company (most clicked first), with or without our partner link. */
export async function bookingClicks(db: D1Db, period: Pick<Period, "from" | "to">, opts: { destino?: string } = {}): Promise<BookingSegment[]> {
  const rows = await all<{ detail: string; n: number }>(
    db,
    `SELECT detail, SUM(n) AS n FROM clicks WHERE day >= ? AND day <= ? AND (${BOOKING_KINDS.map(() => "detail LIKE ?").join(" OR ")})${opts.destino ? " AND destino = ?" : ""} GROUP BY detail`,
    period.from,
    period.to,
    ...BOOKING_KINDS.map((k) => `${k}-%`),
    ...(opts.destino ? [opts.destino] : []),
  );
  const segments = new Map<BookingKind, Map<string, BookingProgram>>();
  for (const r of rows) {
    const d = parseBookingDetail(r.detail);
    if (!d) continue;
    const programs = segments.get(d.kind) ?? new Map<string, BookingProgram>();
    const p = programs.get(d.program) ?? { program: d.program, cliques: 0, parceiro: 0, semParceiro: 0, lista: 0 };
    p.cliques += r.n;
    if (d.partner) p.parceiro += r.n;
    else p.semParceiro += r.n;
    if (d.where === "lista") p.lista += r.n;
    programs.set(d.program, p);
    segments.set(d.kind, programs);
  }
  return [...segments]
    .map(([kind, programs]) => {
      const list = [...programs.values()].sort((a, b) => b.cliques - a.cliques || a.program.localeCompare(b.program));
      return { kind, cliques: list.reduce((t, p) => t + p.cliques, 0), programs: list };
    })
    .sort((a, b) => b.cliques - a.cliques || BOOKING_KINDS.indexOf(a.kind) - BOOKING_KINDS.indexOf(b.kind));
}

export type PlaceRank = { destino: string; place_id: string; roteiro: number; pdf: number };

/** Places most used in itineraries in the period, top `limit` per destination. */
export async function topPlaces(db: D1Db, period: Pick<Period, "from" | "to">, opts: { destino?: string; limit?: number } = {}): Promise<PlaceRank[]> {
  const limit = opts.limit ?? 5;
  const rows = await all<PlaceRank>(
    db,
    `SELECT destino, place_id, SUM(CASE WHEN kind = 'roteiro' THEN n ELSE 0 END) AS roteiro, SUM(CASE WHEN kind = 'pdf' THEN n ELSE 0 END) AS pdf FROM place_hits WHERE day >= ? AND day <= ?${opts.destino ? " AND destino = ?" : ""} GROUP BY destino, place_id ORDER BY destino, roteiro DESC, pdf DESC`,
    period.from,
    period.to,
    ...(opts.destino ? [opts.destino] : []),
  );
  const seen = new Map<string, number>();
  return rows.filter((r) => {
    const n = (seen.get(r.destino) ?? 0) + 1;
    seen.set(r.destino, n);
    return n <= limit;
  });
}

export type TripRow = {
  id: string;
  created_hour: string;
  /** UTC minute of created_hour (0026); null before 24/12/2026. */
  created_min: number | null;
  destino: string;
  dias: number | null;
  versao: number | null;
  versoes: number;
  via: string;
  mes: number | null;
  adultos: number | null;
  criancas: number | null;
  categoria: string | null;
  ocasiao: string | null;
  orcamento: string | null;
  origem_uf: string | null;
  pdf_at: string | null;
  shared_at: string | null;
  saved_at: string | null;
  booked_at: string | null;
  personalized_at: string | null;
  rating: number | null;
  visitante: string | null;
};
/** A listed trip with its person: the code (or the trip id), how many itineraries that person has kept in D1 (90
 * days, any filter) and which one this is, oldest first. */
export type ListedTrip = TripRow & { pessoa: string; person_trips: number; person_pos: number };

const LISTED = `SELECT t.*, COALESCE(t.visitante, t.id) AS pessoa, p.n AS person_trips, p.pos AS person_pos FROM trips t JOIN (
  SELECT id, COUNT(*) OVER (PARTITION BY ${PERSON_ROW}) AS n, ROW_NUMBER() OVER (PARTITION BY ${PERSON_ROW} ORDER BY created_hour, rowid) AS pos FROM trips
) p ON p.id = t.id`;

export async function listTrips(db: D1Db, f: TripFilter, opts: { limit?: number; offset?: number } = {}): Promise<ListedTrip[]> {
  const limit = Math.min(opts.limit ?? 100, 300);
  const offset = Math.max(0, Math.floor(opts.offset ?? 0));
  const w = tripWhere(f, "t");
  return all<ListedTrip>(db, `${LISTED} WHERE ${w.sql} ORDER BY t.created_hour DESC, t.rowid DESC LIMIT ? OFFSET ?`, ...w.args, limit, offset);
}

/** Itineraries and people per Brasília day, for the day headers of Roteiros criados. */
export async function tripsPerDay(db: D1Db, f: TripFilter): Promise<Map<string, { roteiros: number; pessoas: number }>> {
  const w = tripWhere(f);
  const rows = await all<{ d: string; roteiros: number; pessoas: number }>(
    db,
    `SELECT ${TRIP_DAY} AS d, COUNT(*) AS roteiros, COUNT(DISTINCT ${PERSON}) AS pessoas FROM trips WHERE ${w.sql} GROUP BY d`,
    ...w.args,
  );
  return new Map(rows.map((r) => [r.d, { roteiros: r.roteiros, pessoas: r.pessoas }]));
}

export type PersonRow = { pessoa: string; coded: number; roteiros: number; dias: number; first: string; last: string; destinos: string; vias: string; kept: number; booked: number; personalized: number };

/** People of the filter, the latest active first, with their itineraries in the filter (Roteiros criados, "Por pessoa"). */
export async function listPeople(db: D1Db, f: TripFilter, opts: { limit?: number; offset?: number } = {}): Promise<(PersonRow & { last_min: number | null; trips: ListedTrip[] })[]> {
  const limit = Math.min(opts.limit ?? 20, 100);
  const offset = Math.max(0, Math.floor(opts.offset ?? 0));
  const w = tripWhere(f);
  const people = await all<PersonRow>(
    db,
    `SELECT ${PERSON_ROW} AS pessoa, MAX(visitante IS NOT NULL) AS coded, COUNT(*) AS roteiros, COUNT(DISTINCT ${TRIP_DAY}) AS dias, MIN(created_hour) AS first, MAX(created_hour) AS last,
      GROUP_CONCAT(DISTINCT destino) AS destinos, GROUP_CONCAT(DISTINCT via) AS vias, COALESCE(SUM(${KEPT}), 0) AS kept, COUNT(booked_at) AS booked, COUNT(personalized_at) AS personalized
      FROM trips WHERE ${w.sql} GROUP BY pessoa ORDER BY last DESC, pessoa LIMIT ? OFFSET ?`,
    ...w.args,
    limit,
    offset,
  );
  if (!people.length) return [];
  const tw = tripWhere(f, "t");
  const trips = await all<ListedTrip>(
    db,
    `${LISTED} WHERE ${tw.sql} AND COALESCE(t.visitante, t.id) IN (${people.map(() => "?").join(", ")}) ORDER BY t.created_hour DESC, t.rowid DESC`,
    ...tw.args,
    ...people.map((p) => p.pessoa),
  );
  return people.map((p) => {
    const own = trips.filter((t) => t.pessoa === p.pessoa);
    // The minute of the latest itinerary; null when none of that hour has one (made before 24/12/2026).
    const mins = own.flatMap((t) => (t.created_hour === p.last && t.created_min !== null ? [t.created_min] : []));
    return { ...p, last_min: mins.length ? Math.max(...mins) : null, trips: own };
  });
}

/** The channels that brought trips in the period (the options of the channel filter). */
export const tripVias = async (db: D1Db, f: TripFilter) => {
  const w = tripWhere({ from: f.from, to: f.to, ...(f.destino ? { destino: f.destino } : {}) });
  return (await all<{ via: string }>(db, `SELECT via, COUNT(*) AS n FROM trips WHERE ${w.sql} GROUP BY via ORDER BY n DESC`, ...w.args)).map((r) => r.via);
};

/** `created_at` is an instant (UTC), or only the Brasília day for ratings made before 27/12/2026. */
export type FeedbackRow = { id: number; created_at: string; destino: string; dias: number | null; nota: number; texto: string | null; publicavel: number; via: string };
export const recentFeedback = (db: D1Db, limit = 50, offset = 0) =>
  all<FeedbackRow>(db, "SELECT id, created_at, destino, dias, nota, texto, publicavel, via FROM feedback ORDER BY created_at DESC, id DESC LIMIT ?1 OFFSET ?2", limit, Math.max(0, Math.floor(offset)));
export const feedbackCount = async (db: D1Db) => (await db.prepare("SELECT COUNT(*) AS n FROM feedback").bind().first<{ n: number }>())?.n ?? 0;

export type GuideVotes = { path: string; like: number; dislike: number; share: number };
export const guideVotes = (db: D1Db, now: Date) =>
  all<GuideVotes>(
    db,
    "SELECT path, SUM(CASE WHEN kind = 'like' THEN n ELSE 0 END) AS like, SUM(CASE WHEN kind = 'dislike' THEN n ELSE 0 END) AS dislike, SUM(CASE WHEN kind = 'share' THEN n ELSE 0 END) AS share FROM guide_votes WHERE day > ?1 GROUP BY path ORDER BY like DESC, share DESC",
    daysAgo(now, 28),
  );

/** `last` is an instant (UTC), or only the day for reports made before migration 0033. */
export type ReportRow = { destino: string; place_id: string; kind: string; n: number; last: string };
export const placeReports = (db: D1Db, now: Date) =>
  all<ReportRow>(
    db,
    "SELECT destino, place_id, kind, SUM(n) AS n, MAX(COALESCE(last_at, day)) AS last FROM place_reports WHERE day > ?1 GROUP BY destino, place_id, kind ORDER BY n DESC, last DESC",
    daysAgo(now, 90),
  );

