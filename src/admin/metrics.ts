/**
 * What the admin panel reads from D1 for Métricas, Roteiros and Interações (docs/desenho-painel-admin.md, fase 2).
 * Pure helpers (rates, deltas, p75) are exported for the tests; the queries take the D1 subset of store.ts.
 */
import type { D1Db } from "./store";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (now: Date, n: number) => iso(new Date(now.getTime() - n * 86_400_000));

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

export type Overview = {
  sinceTrips: string | null;
  lastEventDay: string | null;
  kpis: { label: string; d: Delta }[];
  funnel28: { inicio: number; roteiro: number; acao: number };
  perDay: { day: string; roteiro: number; pdf: number }[];
  byVia: { via: string; inicio: number; roteiro: number; acao: number }[];
  byDestino: { destino: string; roteiro: number; acao: number }[];
  vitals: { metric: string; p75: number | null; tone: string }[];
  rating: { avg: number | null; n: number };
};

/** Everything of the Métricas screen. Funnel numbers come from `events` (daily, longer history than `trips`). */
export async function overview(db: D1Db, now: Date): Promise<Overview> {
  // Closed days only (until yesterday, UTC like `events.day`): a half day against a full one distorts the deltas.
  const end = daysAgo(now, 1);
  const d7 = daysAgo(now, 8);
  const d14 = daysAgo(now, 15);
  const d28 = daysAgo(now, 29);
  const ev = await all<{ event: string; recent: number; prev: number; m28: number }>(
    db,
    "SELECT event, SUM(CASE WHEN day > ?1 THEN n ELSE 0 END) AS recent, SUM(CASE WHEN day > ?2 AND day <= ?1 THEN n ELSE 0 END) AS prev, SUM(CASE WHEN day > ?3 THEN n ELSE 0 END) AS m28 FROM events WHERE day > ?3 AND day <= ?4 GROUP BY event",
    d7,
    d14,
    d28,
    end,
  );
  const e = (name: string) => ev.find((r) => r.event === name) ?? { recent: 0, prev: 0, m28: 0 };
  const likes = await all<{ recent: number; prev: number }>(
    db,
    "SELECT SUM(CASE WHEN day > ?1 THEN n ELSE 0 END) AS recent, SUM(CASE WHEN day > ?2 AND day <= ?1 THEN n ELSE 0 END) AS prev FROM guide_votes WHERE kind = 'like' AND day > ?2 AND day <= ?3",
    d7,
    d14,
    end,
  );
  const fb = await all<{ recent: number; prev: number; avg: number | null; n28: number }>(
    db,
    "SELECT SUM(CASE WHEN created_at > ?1 THEN 1 ELSE 0 END) AS recent, SUM(CASE WHEN created_at > ?2 AND created_at <= ?1 THEN 1 ELSE 0 END) AS prev, AVG(CASE WHEN created_at > ?3 THEN nota END) AS avg, SUM(CASE WHEN created_at > ?3 THEN 1 ELSE 0 END) AS n28 FROM feedback WHERE created_at > ?3 AND created_at < ?4",
    d7,
    d14,
    d28,
    daysAgo(now, 0),
  );
  const acao = (x: { recent: number; prev: number; m28: number }, y: typeof x) => ({ recent: x.recent + y.recent, prev: x.prev + y.prev, m28: x.m28 + y.m28 });
  const kept = acao(e("pdf"), e("compartilhar"));
  const kpis = [
    { label: "Inícios", d: delta(e("inicio").recent, e("inicio").prev) },
    { label: "Roteiros", d: delta(e("roteiro").recent, e("roteiro").prev) },
    { label: "PDF ou compartilhado", d: delta(kept.recent, kept.prev) },
    { label: "Salvaram", d: delta(e("salvar").recent, e("salvar").prev) },
    { label: "Cliques de reserva", d: delta(e("reserva").recent, e("reserva").prev) },
    { label: "Curtidas em guias", d: delta(likes[0]?.recent ?? 0, likes[0]?.prev ?? 0) },
  ];
  const perDayRows = await all<{ day: string; event: string; n: number }>(db, "SELECT day, event, SUM(n) AS n FROM events WHERE day > ?1 AND day <= ?2 AND event IN ('roteiro', 'pdf') GROUP BY day, event", d28, end);
  const perDay: Overview["perDay"] = [];
  for (let i = 28; i >= 1; i--) {
    const day = daysAgo(now, i);
    perDay.push({ day, roteiro: perDayRows.find((r) => r.day === day && r.event === "roteiro")?.n ?? 0, pdf: perDayRows.find((r) => r.day === day && r.event === "pdf")?.n ?? 0 });
  }
  const byVia = await all<{ via: string; inicio: number; roteiro: number; acao: number }>(
    db,
    "SELECT via, SUM(CASE WHEN event = 'inicio' THEN n ELSE 0 END) AS inicio, SUM(CASE WHEN event = 'roteiro' THEN n ELSE 0 END) AS roteiro, SUM(CASE WHEN event IN ('pdf', 'compartilhar') THEN n ELSE 0 END) AS acao FROM events WHERE day > ?1 AND day <= ?2 GROUP BY via ORDER BY roteiro DESC, inicio DESC LIMIT 12",
    d28,
    end,
  );
  const byDestino = await all<{ destino: string; roteiro: number; acao: number }>(
    db,
    "SELECT destino, SUM(CASE WHEN event = 'roteiro' THEN n ELSE 0 END) AS roteiro, SUM(CASE WHEN event IN ('pdf', 'compartilhar') THEN n ELSE 0 END) AS acao FROM events WHERE day > ?1 AND day <= ?2 AND destino NOT IN ('-', 'auto') GROUP BY destino HAVING roteiro > 0 ORDER BY roteiro DESC",
    d28,
    end,
  );
  const vit = await all<{ metric: string; upto: number; n: number }>(db, "SELECT metric, upto, SUM(n) AS n FROM vitals WHERE day > ?1 AND metric IN ('LCP', 'INP', 'CLS') GROUP BY metric, upto", d28);
  const vitals = ["LCP", "INP", "CLS"].map((metric) => {
    const v = p75(vit.filter((r) => r.metric === metric));
    return { metric, p75: v, tone: vitalTone(metric, v) };
  });
  const since = await db.prepare("SELECT MIN(created_hour) AS h FROM trips").bind().first<{ h: string | null }>();
  const last = await db.prepare("SELECT MAX(day) AS d FROM events").bind().first<{ d: string | null }>();
  return {
    sinceTrips: since?.h ?? null,
    lastEventDay: last?.d ?? null,
    kpis,
    funnel28: { inicio: e("inicio").m28, roteiro: e("roteiro").m28, acao: kept.m28 },
    perDay,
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
