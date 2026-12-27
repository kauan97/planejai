/**
 * The bell of /admin (tech lead, 18/12/2026: "see if we are growing without running commands"). It joins:
 * - the Claude's deliveries not opened yet (social_activity);
 * - the site's interactions (admin_feed: ratings, guide likes, place reports, milestones), one row per thing per day;
 * - yesterday's summary (itineraries, PDFs, saves), once, until opened;
 * - a health alert when no funnel event arrived for 2 days (the site stopped measuring, or nobody came);
 * - "Pedidos ao Claude" that need him or are over (claude-requests.ts), and a to-do while any still waits for him;
 * - reel themes waiting for his ok (reel-themes.ts), a to-do until he decides.
 * Each item opens through /admin/ir/<key>, which marks it seen and goes to the right screen.
 */
import { markRequestSeen, ringing, ringTitle } from "./claude-requests";
import { commentCounts } from "./ig-comments";
import { pendingThemes } from "./reel-themes";
import type { D1Db } from "./store";
import { brDay } from "@/app/api/day";

export type BellKind = "pedido" | "tema" | "entrega" | "comentario" | "avaliacao" | "curtida" | "reporte" | "marco" | "resumo" | "saude" | "negocio";
export type BellItem = { key: string; kind: BellKind; title: string; detail?: string; at: string; count?: number; low?: boolean };

const yesterday = (now: Date) => brDay(now, 1);

export async function loadBell(db: D1Db, now: Date): Promise<BellItem[]> {
  const items: BellItem[] = [];
  const deliveries = (
    await db
      .prepare("SELECT id, post_id, revision, kind, target, created_at FROM social_activity WHERE actor = 'claude' AND seen_at IS NULL ORDER BY id DESC LIMIT 20")
      .bind()
      .all<{ id: number; post_id: string; revision: number; kind: string; target: string | null; created_at: string }>()
  ).results;
  for (const d of deliveries) {
    items.push({
      key: `c${d.id}`,
      kind: "entrega",
      title: d.kind === "criado" ? `Post novo para revisar: ${d.post_id}` : `Revisão ${d.revision} pronta: ${d.post_id}`,
      detail: d.target ? `Mudou: ${d.target}` : undefined,
      at: d.created_at,
    });
  }
  const feed = await db
    .prepare("SELECT id, kind, n, title, detail, updated_at FROM admin_feed WHERE seen_at IS NULL ORDER BY updated_at DESC LIMIT 30")
    .bind()
    .all<{ id: number; kind: BellKind; n: number; title: string; detail: string | null; updated_at: string }>()
    .then((r) => r.results)
    .catch(() => []);
  for (const f of feed) {
    const low = f.kind === "avaliacao" && /Avaliação [1-3]★/.test(f.title);
    items.push({ key: `f${f.id}`, kind: f.kind, title: f.title, detail: f.detail ?? undefined, at: f.updated_at, count: f.n > 1 ? f.n : undefined, ...(low ? { low } : {}) });
  }

  const day = yesterday(now);
  const seenSummary = await db.prepare("SELECT value FROM admin_state WHERE key = 'resumo_visto'").bind().first<{ value: string }>().catch(() => null);
  if (seenSummary?.value !== day) {
    const ev = (await db.prepare("SELECT event, SUM(n) AS n FROM events WHERE day = ?1 GROUP BY event").bind(day).all<{ event: string; n: number }>()).results;
    const n = (e: string) => ev.find((r) => r.event === e)?.n ?? 0;
    if (ev.length) {
      items.push({
        key: `r${day}`,
        kind: "resumo",
        title: `Ontem: ${n("roteiro")} roteiro${n("roteiro") === 1 ? "" : "s"}, ${n("pdf")} PDF${n("pdf") === 1 ? "" : "s"}`,
        detail: `${n("inicio")} começaram · ${n("compartilhar")} compartilharam · ${n("salvar")} salvaram · ${n("reserva")} cliques de reserva`,
        at: new Date(`${day}T23:59:00-03:00`).toISOString(),
      });
    }
  }
  const last = await db.prepare("SELECT MAX(day) AS d FROM events").bind().first<{ d: string | null }>();
  if (last?.d && last.d < yesterday(new Date(now.getTime() - 86_400_000))) {
    items.push({ key: "h", kind: "saude", title: `Nenhum evento do site desde ${last.d.split("-").reverse().join("/")}`, detail: "O site parou de medir ou ninguém entrou. Confira o deploy e o /api/evento.", at: now.toISOString() });
  }
  // Instagram drafts waiting for a tap (docs/desenho-radar-instagram.md): a to-do, it leaves when the drafts are handled.
  const ig = await commentCounts(db).catch(() => null);
  if (ig && ig.replies + ig.comments > 0) {
    const parts = [ig.replies ? `${ig.replies} resposta${ig.replies > 1 ? "s" : ""} para enviar` : "", ig.comments ? `${ig.comments} comentário${ig.comments > 1 ? "s" : ""} para postar` : ""].filter(Boolean);
    items.push({ key: "ig", kind: "comentario", title: `Instagram: ${parts.join(", ")}`, detail: "Rascunhos do Claude, prontos para o seu toque", at: ig.latest ?? now.toISOString() });
  }
  // To-dos (tech lead, 25/12/2026): they stay until handled, not only until the bell is opened.
  const themes = await pendingThemes(db).catch(() => null);
  if (themes?.n) {
    items.push({ key: "tm", kind: "tema", title: `${themes.n} tema${themes.n > 1 ? "s" : ""} de reel para aprovar`, detail: "O Claude só faz reel com tema aprovado", at: themes.latest ?? now.toISOString() });
  }
  const rings = await ringing(db).catch(() => []);
  const waiting = await db
    .prepare("SELECT id, updated_at FROM claude_requests WHERE status = 'preciso' ORDER BY updated_at DESC")
    .bind()
    .all<{ id: number; updated_at: string }>()
    .then((r) => r.results.filter((w) => !rings.some((g) => g.id === w.id)))
    .catch(() => []);
  if (waiting.length) {
    const ids = waiting.map((w) => `#${w.id}`).join(", ");
    items.push({ key: "pq", kind: "pedido", title: `${waiting.length === 1 ? `Pedido ${ids}` : `Pedidos ${ids}`}: o Claude precisa de você`, detail: "Responda na tela de pedidos", at: waiting[0]!.updated_at });
  }
  for (const r of rings) {
    const short = r.body.length > 70 ? `${r.body.slice(0, 70).replace(/\s+\S*$/, "")}…` : r.body;
    items.push({ key: `q${r.id}`, kind: "pedido", title: ringTitle(r), detail: short, at: r.ring_at });
  }
  // The health alert, then a low rating or a request waiting for him (both need him), go first; the rest newest first.
  const rank = (i: BellItem) => (i.kind === "saude" ? 3 : i.low ? 2 : i.kind === "pedido" && i.title.includes("precisa de você") ? 2 : 0);
  return items.sort((a, b) => rank(b) - rank(a) || b.at.localeCompare(a.at));
}

/** Where a bell item leads, after being marked seen (/admin/ir/<key>). */
export async function openBellItem(db: D1Db, key: string, now: Date): Promise<string> {
  const at = now.toISOString();
  if (/^c\d+$/.test(key)) {
    const a = await db.prepare("SELECT post_id, revision FROM social_activity WHERE id = ?1").bind(Number(key.slice(1))).first<{ post_id: string; revision: number }>();
    if (!a) return "/admin";
    await db.prepare("UPDATE social_activity SET seen_at = ?1 WHERE post_id = ?2 AND actor = 'claude' AND seen_at IS NULL").bind(at, a.post_id).run();
    return `/admin/post/${a.post_id}?rev=${a.revision}#historico`;
  }
  if (/^f\d+$/.test(key)) {
    const f = await db.prepare("SELECT kind, href FROM admin_feed WHERE id = ?1").bind(Number(key.slice(1))).first<{ kind: string; href: string | null }>();
    await db.prepare("UPDATE admin_feed SET seen_at = ?1 WHERE id = ?2").bind(at, Number(key.slice(1))).run();
    if (f?.href?.startsWith("/admin")) return f.href;
    if (f?.kind === "curtida") return "/admin/interacoes#guias";
    if (f?.kind === "reporte") return "/admin/interacoes#reportes";
    return "/admin/interacoes";
  }
  if (key === "ig") return "/admin/comentarios";
  if (key === "tm") return "/admin/temas#sugeridos";
  if (key === "pq") return "/admin/pedidos#precisa";
  if (/^q\d+$/.test(key)) {
    await markRequestSeen(db, Number(key.slice(1)), now);
    return `/admin/pedidos#p${key.slice(1)}`;
  }
  if (/^r\d{4}-\d{2}-\d{2}$/.test(key)) {
    await db.prepare("INSERT INTO admin_state (key, value) VALUES ('resumo_visto', ?1) ON CONFLICT (key) DO UPDATE SET value = excluded.value").bind(key.slice(1)).run();
    return "/admin/metricas";
  }
  return "/admin/metricas";
}

export async function markBellSeen(db: D1Db, now: Date): Promise<void> {
  const at = now.toISOString();
  await db.prepare("UPDATE social_activity SET seen_at = ?1 WHERE actor = 'claude' AND seen_at IS NULL").bind(at).run();
  await db.prepare("UPDATE admin_feed SET seen_at = ?1 WHERE seen_at IS NULL").bind(at).run();
  await markRequestSeen(db, null, now).catch(() => undefined);
  await db
    .prepare("INSERT INTO admin_state (key, value) VALUES ('resumo_visto', ?1) ON CONFLICT (key) DO UPDATE SET value = excluded.value")
    .bind(yesterday(now))
    .run();
}
