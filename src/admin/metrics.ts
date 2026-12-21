/**
 * What the admin panel reads from D1 for Métricas, Roteiros and Interações (docs/desenho-painel-admin.md, fase 2).
 * Pure helpers (rates, deltas, p75) are exported for the tests; the queries take the D1 subset of store.ts.
 */
import { brDay } from "@/app/api/day";
import type { D1Db } from "./store";

/** Brasília day `n` days before `now` (0 = today): every daily counter is written under that day (api/day.ts). */
const daysAgo = (now: Date, n: number) => brDay(now, n);
/** A trip's Brasília day, from its UTC `created_hour` ("2026-12-21T13"). */
const TRIP_DAY = "substr(datetime(created_hour || ':00:00', '-3 hours'), 1, 10)";
const TRIP_HOUR = "CAST(substr(datetime(created_hour || ':00:00', '-3 hours'), 12, 2) AS INTEGER)";

/** Phase 1 exit criteria (CLAUDE.md): ≥ 40% of starts reach the itinerary; 15–25% download or share. */
export const GOALS = { reach: 0.4, keep: 0.15 } as const;
/** Below this the panel says "n pequeno" instead of a percentage that swings 300%. */
export const SMALL_N = 30;

export type Delta = { now: number; before: number; pct: number | null; small: boolean };

export function delta(now: number, before: number): Delta {
  const small = now + before < SMALL_N;
  return { now, before, pct: before > 0 ? Math.round(((now - before) / before) * 100) : null, small };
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
const all = async <T = Row>(db: D1Db, sql: string, ...args: unknown[]) => (await db.prepare(sql).bind(...args).all<T>()).results;

/** `acessos`: page loads (one TTFB beacon per landing in `vitals`, unsampled; navigation inside the app does not count). */
export type DayPoint = { day: string; acessos: number; roteiro: number; kept: number; inicio: number };
/** One hour of the last 24, as its UTC `created_hour` ("2026-12-21T13"). */
export type HourPoint = { hour: string; roteiro: number; kept: number };
export type Insight = { icon: "chart" | "star" | "clock" | "share" | "pin" | "file"; text: string };

export type Overview = {
  today: string;
  sinceTrips: string | null;
  lastEventDay: string | null;
  /** So far today (Brasília): starts, unique itineraries, PDF or share; and yesterday up to the same hour. */
  now: { acessos: number; inicio: number; roteiro: number; kept: number; yesterdaySameHour: number };
  /** The last 24 hours, oldest first: where a post's effect shows the same day. */
  perHour: HourPoint[];
  kpis: { label: string; d: Delta }[];
  /**
   * 28 days up to today. `form`: itineraries that came from a form opened in the same tab (the "tempo-*" bucket of
   * the first "roteiro", once per form), so `form / inicio` never passes 100%. `roteiro` and `kept`: unique trips.
   */
  funnel28: { inicio: number; form: number; roteiro: number; kept: number };
  perDay: DayPoint[];
  insights: Insight[];
  byVia: { via: string; inicio: number; roteiro: number; acao: number }[];
  byDestino: { destino: string; roteiro: number; acao: number }[];
  vitals: { metric: string; p75: number | null; tone: string }[];
  rating: { avg: number | null; n: number };
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Plain-language notes under the daily chart, computed (never written by hand): the week against the one before,
 * what share keeps the PDF, and where and when itineraries come from. (Today against yesterday is the line on top.)
 * A note that needs a sample says so instead of a percentage that swings.
 */
export function insights(perDay: DayPoint[], extra: { topVia?: { via: string; n: number }; topDest?: { destino: string; n: number }; peakHour?: { h: number; n: number }; total7: number }, destName: (id: string) => string = (id) => id): Insight[] {
  const out: Insight[] = [];
  const last7 = perDay.slice(-7).reduce((a, d) => a + d.roteiro, 0);
  const prev7 = perDay.slice(-14, -7).reduce((a, d) => a + d.roteiro, 0);
  if (prev7 >= 10) {
    const pct = Math.round(((last7 - prev7) / prev7) * 100);
    out.push({ icon: "chart", text: `7 dias até hoje: ${last7} roteiros, ${pct >= 0 ? "+" : "−"}${Math.abs(pct)}% contra os 7 anteriores (${prev7}).` });
  } else if (last7) {
    out.push({ icon: "chart", text: `7 dias até hoje: ${last7} roteiros (semana anterior sem amostra para comparar).` });
  }
  const kept7 = perDay.slice(-7).reduce((a, d) => a + d.kept, 0);
  if (last7) {
    const share = Math.round((kept7 / last7) * 100);
    const note = last7 < SMALL_N ? " Amostra pequena." : share >= GOALS.keep * 100 ? " Dentro da meta de 15%." : " Abaixo da meta de 15%.";
    out.push({ icon: "file", text: `${kept7} de ${last7} roteiros dos últimos 7 dias viraram PDF ou compartilhamento (${share}%).${note}` });
  }
  if (extra.topVia && extra.total7) out.push({ icon: "share", text: `Canal que mais trouxe roteiros em 7 dias: ${extra.topVia.via} (${extra.topVia.n} de ${extra.total7}).` });
  if (extra.topDest && extra.total7) out.push({ icon: "pin", text: `Destino mais montado em 7 dias: ${destName(extra.topDest.destino)} (${extra.topDest.n} de ${extra.total7}).` });
  if (extra.peakHour && extra.total7 >= 10) out.push({ icon: "clock", text: `Horário de pico em 7 dias: das ${extra.peakHour.h}h às ${extra.peakHour.h + 1}h (${plural(extra.peakHour.n, "roteiro", "roteiros")}).` });
  return out;
}

/**
 * Everything of the Métricas screen, live: windows end today (Brasília) so the panel follows the day as it happens.
 * Starts and actions per event come from `events`; itineraries and their PDF/share come from `trips`, each trip once.
 */
export async function overview(db: D1Db, now: Date, destName?: (id: string) => string): Promise<Overview> {
  const today = daysAgo(now, 0);
  const d7 = daysAgo(now, 7);
  const d14 = daysAgo(now, 14);
  const d28 = daysAgo(now, 28);
  const ev = await all<{ event: string; recent: number; prev: number; m28: number; today: number }>(
    db,
    "SELECT event, SUM(CASE WHEN day > ?1 THEN n ELSE 0 END) AS recent, SUM(CASE WHEN day > ?2 AND day <= ?1 THEN n ELSE 0 END) AS prev, SUM(CASE WHEN day > ?3 THEN n ELSE 0 END) AS m28, SUM(CASE WHEN day = ?4 THEN n ELSE 0 END) AS today FROM events WHERE day > ?3 AND day <= ?4 GROUP BY event",
    d7,
    d14,
    d28,
    today,
  );
  const e = (name: string) => ev.find((r) => r.event === name) ?? { recent: 0, prev: 0, m28: 0, today: 0 };
  const trips = await all<{ day: string; roteiro: number; kept: number }>(
    db,
    `SELECT ${TRIP_DAY} AS day, COUNT(*) AS roteiro, SUM(CASE WHEN pdf_at IS NOT NULL OR shared_at IS NOT NULL THEN 1 ELSE 0 END) AS kept FROM trips WHERE ${TRIP_DAY} > ?1 GROUP BY day`,
    d28,
  );
  const sumTrips = (from: string, to: string, k: "roteiro" | "kept") => trips.filter((t) => t.day > from && t.day <= to).reduce((a, t) => a + t[k], 0);
  const form = await db
    .prepare("SELECT SUM(n) AS n FROM clicks WHERE detail LIKE 'tempo-%' AND day > ?1 AND day <= ?2")
    .bind(d28, today)
    .first<{ n: number | null }>();
  const likes = await all<{ recent: number; prev: number }>(
    db,
    "SELECT SUM(CASE WHEN day > ?1 THEN n ELSE 0 END) AS recent, SUM(CASE WHEN day > ?2 AND day <= ?1 THEN n ELSE 0 END) AS prev FROM guide_votes WHERE kind = 'like' AND day > ?2 AND day <= ?3",
    d7,
    d14,
    today,
  );
  const fb = await all<{ avg: number | null; n28: number }>(db, "SELECT AVG(nota) AS avg, COUNT(*) AS n28 FROM feedback WHERE created_at > ?1", d28);
  const kpis = [
    { label: "Inícios", d: delta(e("inicio").recent, e("inicio").prev) },
    { label: "Roteiros", d: delta(sumTrips(d7, today, "roteiro"), sumTrips(d14, d7, "roteiro")) },
    { label: "PDF ou compartilhado", d: delta(sumTrips(d7, today, "kept"), sumTrips(d14, d7, "kept")) },
    { label: "Salvaram", d: delta(e("salvar").recent, e("salvar").prev) },
    { label: "Cliques de reserva", d: delta(e("reserva").recent, e("reserva").prev) },
    { label: "Curtidas em guias", d: delta(likes[0]?.recent ?? 0, likes[0]?.prev ?? 0) },
  ];
  const startRows = await all<{ day: string; n: number }>(db, "SELECT day, SUM(n) AS n FROM events WHERE event = 'inicio' AND day > ?1 AND day <= ?2 GROUP BY day", d28, today);
  const loadRows = await all<{ day: string; n: number }>(db, "SELECT day, SUM(n) AS n FROM vitals WHERE metric = 'TTFB' AND day > ?1 AND day <= ?2 GROUP BY day", d28, today);
  const perDay: DayPoint[] = [];
  for (let i = 27; i >= 0; i--) {
    const day = daysAgo(now, i);
    const t = trips.find((r) => r.day === day);
    perDay.push({ day, acessos: loadRows.find((r) => r.day === day)?.n ?? 0, roteiro: t?.roteiro ?? 0, kept: t?.kept ?? 0, inicio: startRows.find((r) => r.day === day)?.n ?? 0 });
  }
  const sumLoads = (from: string, to: string) => perDay.filter((d) => d.day > from && d.day <= to).reduce((a, d) => a + d.acessos, 0);
  kpis.unshift({ label: "Acessos", d: delta(sumLoads(d7, today), sumLoads(d14, d7)) });
  const top = <T>(sql: string) => db.prepare(sql).bind(d7).first<T>();
  const topVia = await top<{ via: string; n: number }>(`SELECT via, COUNT(*) AS n FROM trips WHERE ${TRIP_DAY} > ?1 GROUP BY via ORDER BY n DESC LIMIT 1`);
  const topDest = await top<{ destino: string; n: number }>(`SELECT destino, COUNT(*) AS n FROM trips WHERE ${TRIP_DAY} > ?1 GROUP BY destino ORDER BY n DESC LIMIT 1`);
  const peakHour = await top<{ h: number; n: number }>(`SELECT ${TRIP_HOUR} AS h, COUNT(*) AS n FROM trips WHERE ${TRIP_DAY} > ?1 GROUP BY h ORDER BY n DESC, h LIMIT 1`);
  const total7 = sumTrips(d7, today, "roteiro");
  const hourNow = now.toISOString().slice(0, 13);
  const hourKey = (back: number) => new Date(now.getTime() - back * 3_600_000).toISOString().slice(0, 13);
  const hourRows = await all<{ hour: string; roteiro: number; kept: number }>(
    db,
    "SELECT created_hour AS hour, COUNT(*) AS roteiro, SUM(CASE WHEN pdf_at IS NOT NULL OR shared_at IS NOT NULL THEN 1 ELSE 0 END) AS kept FROM trips WHERE created_hour > ?1 AND created_hour <= ?2 GROUP BY created_hour",
    hourKey(24),
    hourNow,
  );
  const perHour: HourPoint[] = [];
  for (let i = 23; i >= 0; i--) {
    const hour = hourKey(i);
    const r = hourRows.find((x) => x.hour === hour);
    perHour.push({ hour, roteiro: r?.roteiro ?? 0, kept: r?.kept ?? 0 });
  }
  const brHour = Number(new Date(now.getTime() - 3 * 3_600_000).toISOString().slice(11, 13));
  const ySame = await db
    .prepare(`SELECT COUNT(*) AS n FROM trips WHERE ${TRIP_DAY} = ?1 AND ${TRIP_HOUR} <= ?2`)
    .bind(daysAgo(now, 1), brHour)
    .first<{ n: number }>();
  const byVia = await all<{ via: string; inicio: number; roteiro: number; acao: number }>(
    db,
    "SELECT via, SUM(CASE WHEN event = 'inicio' THEN n ELSE 0 END) AS inicio, SUM(CASE WHEN event = 'roteiro' THEN n ELSE 0 END) AS roteiro, SUM(CASE WHEN event IN ('pdf', 'compartilhar') THEN n ELSE 0 END) AS acao FROM events WHERE day > ?1 AND day <= ?2 GROUP BY via ORDER BY roteiro DESC, inicio DESC LIMIT 12",
    d28,
    today,
  );
  const byDestino = await all<{ destino: string; roteiro: number; acao: number }>(
    db,
    `SELECT destino, COUNT(*) AS roteiro, SUM(CASE WHEN pdf_at IS NOT NULL OR shared_at IS NOT NULL THEN 1 ELSE 0 END) AS acao FROM trips WHERE ${TRIP_DAY} > ?1 GROUP BY destino ORDER BY roteiro DESC`,
    d28,
  );
  const vit = await all<{ metric: string; upto: number; n: number }>(db, "SELECT metric, upto, SUM(n) AS n FROM vitals WHERE day > ?1 AND metric IN ('LCP', 'INP', 'CLS') GROUP BY metric, upto", d28);
  const vitals = ["LCP", "INP", "CLS"].map((metric) => {
    const v = p75(vit.filter((r) => r.metric === metric));
    return { metric, p75: v, tone: vitalTone(metric, v) };
  });
  const since = await db.prepare("SELECT MIN(created_hour) AS h FROM trips").bind().first<{ h: string | null }>();
  const last = await db.prepare("SELECT MAX(day) AS d FROM events").bind().first<{ d: string | null }>();
  const todayPoint = perDay.at(-1)!;
  return {
    today,
    sinceTrips: since?.h ?? null,
    lastEventDay: last?.d ?? null,
    now: { acessos: todayPoint.acessos, inicio: e("inicio").today, roteiro: todayPoint.roteiro, kept: todayPoint.kept, yesterdaySameHour: ySame?.n ?? 0 },
    perHour,
    kpis,
    funnel28: { inicio: e("inicio").m28, form: form?.n ?? 0, roteiro: sumTrips(d28, today, "roteiro"), kept: sumTrips(d28, today, "kept") },
    perDay,
    insights: insights(perDay, { ...(topVia ? { topVia } : {}), ...(topDest ? { topDest } : {}), ...(peakHour ? { peakHour } : {}), total7 }, destName),
    byVia,
    byDestino,
    vitals,
    rating: { avg: fb[0]?.avg ?? null, n: fb[0]?.n28 ?? 0 },
  };
}

export type PlaceRank = { destino: string; place_id: string; roteiro: number; pdf: number };

/** Places most used in itineraries (28 days), top `limit` per destination. */
export async function topPlaces(db: D1Db, now: Date, limit = 5): Promise<PlaceRank[]> {
  const rows = await all<PlaceRank>(
    db,
    "SELECT destino, place_id, SUM(CASE WHEN kind = 'roteiro' THEN n ELSE 0 END) AS roteiro, SUM(CASE WHEN kind = 'pdf' THEN n ELSE 0 END) AS pdf FROM place_hits WHERE day > ?1 GROUP BY destino, place_id ORDER BY destino, roteiro DESC, pdf DESC",
    daysAgo(now, 28),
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
  rating: number | null;
};

export async function recentTrips(db: D1Db, opts: { destino?: string; limit?: number; offset?: number } = {}): Promise<TripRow[]> {
  const limit = Math.min(opts.limit ?? 100, 300);
  const offset = Math.max(0, Math.floor(opts.offset ?? 0));
  return opts.destino
    ? all<TripRow>(db, "SELECT * FROM trips WHERE destino = ?1 ORDER BY created_hour DESC, rowid DESC LIMIT ?2 OFFSET ?3", opts.destino, limit, offset)
    : all<TripRow>(db, "SELECT * FROM trips ORDER BY created_hour DESC, rowid DESC LIMIT ?1 OFFSET ?2", limit, offset);
}

export async function tripTotals(db: D1Db): Promise<{ n: number; pdf: number; shared: number; saved: number; booked: number; rated: number }> {
  return (
    (await db
      .prepare("SELECT COUNT(*) AS n, COUNT(pdf_at) AS pdf, COUNT(shared_at) AS shared, COUNT(saved_at) AS saved, COUNT(booked_at) AS booked, COUNT(rating) AS rated FROM trips")
      .bind()
      .first<{ n: number; pdf: number; shared: number; saved: number; booked: number; rated: number }>()) ?? { n: 0, pdf: 0, shared: 0, saved: 0, booked: 0, rated: 0 }
  );
}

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

export type ReportRow = { destino: string; place_id: string; kind: string; n: number; last: string };
export const placeReports = (db: D1Db, now: Date) =>
  all<ReportRow>(
    db,
    "SELECT destino, place_id, kind, SUM(n) AS n, MAX(day) AS last FROM place_reports WHERE day > ?1 GROUP BY destino, place_id, kind ORDER BY n DESC, last DESC",
    daysAgo(now, 90),
  );

/** Itineraries per Brasília day (UTC−3, no DST since 2019), for the day headers of Roteiros criados. */
export async function tripsPerDay(db: D1Db, destino?: string): Promise<Map<string, number>> {
  const day = "substr(datetime(created_hour || ':00:00', '-3 hours'), 1, 10)";
  const rows = destino
    ? await all<{ d: string; n: number }>(db, `SELECT ${day} AS d, COUNT(*) AS n FROM trips WHERE destino = ?1 GROUP BY d`, destino)
    : await all<{ d: string; n: number }>(db, `SELECT ${day} AS d, COUNT(*) AS n FROM trips GROUP BY d`);
  return new Map(rows.map((r) => [r.d, r.n]));
}
