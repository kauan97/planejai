/**
 * The history of a post in /admin, Jira-like, newest first: the tech lead's requests and approvals and the Claude's
 * deliveries (social_activity in D1), plus the workflow steps read from post.json (approved, published, stories,
 * media removed). Pure, so it is tested without a Worker.
 */
import type { Change } from "@/social/revision";
import { TARGET_LABELS, targetNames, targetOf, targetTime, type SocialPost } from "@/social/schema";
import { when } from "./format";
import { RESCHEDULE_TARGET, SCRIPT_TARGET, type Activity } from "./store";

export type TimelineActor = "voce" | "claude" | "sistema";

export type TimelineEntry = {
  key: string;
  at: string;
  actor: TimelineActor;
  title: string;
  revision?: number;
  chips?: string[];
  quote?: string;
  status?: { label: string; tone: "aberto" | "ok" | "erro" };
  note?: string;
  link?: { href: string; label: string };
  /** Claude deliveries: the before and after of each part. */
  changes?: Change[];
};

function parseChanges(json: string | null | undefined): Change[] | undefined {
  if (!json) return undefined;
  try {
    const v = JSON.parse(json) as unknown;
    return Array.isArray(v) ? (v as Change[]) : undefined;
  } catch {
    return undefined;
  }
}

const SHORT = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fmtShort = (iso: string) => SHORT.format(new Date(iso));

export function buildTimeline(post: SocialPost, activity: Activity[]): TimelineEntry[] {
  const out: TimelineEntry[] = [];
  const requests = activity.filter((a) => a.kind === "alteracao");
  const firstDelivery = activity.find((a) => a.actor === "claude");

  for (const a of activity) {
    const chips = a.target ? a.target.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    if (a.kind === "alteracao") {
      out.push({
        key: `a${a.id}`,
        at: a.created_at,
        actor: "voce",
        title: "Você pediu uma alteração",
        revision: a.revision,
        chips,
        quote: a.body ?? undefined,
        status: a.resolved_at
          ? { label: a.resolved_revision ? `Atendido na revisão ${a.resolved_revision}` : "Atendido", tone: "ok" }
          : { label: "Aberto", tone: "aberto" },
      });
    } else if (a.kind === "aprovacao") {
      // body: the publishing time picked in the approve dialog (approvals from before 18/12/2026 have none).
      const at = a.body && !Number.isNaN(Date.parse(a.body)) ? a.body : undefined;
      const title = a.target === RESCHEDULE_TARGET ? "Você mudou o horário" : a.target === SCRIPT_TARGET ? `Você aprovou o roteiro e as imagens da revisão ${a.revision}` : `Você aprovou a revisão ${a.revision}`;
      out.push({ key: `a${a.id}`, at: a.created_at, actor: "voce", title, revision: a.revision, note: at ? `Para sair ${when(at)}` : undefined });
    } else {
      const answered = requests.filter((r) => r.resolved_revision === a.revision);
      out.push({
        key: `a${a.id}`,
        at: a.created_at,
        actor: "claude",
        title: a.kind === "criado" || a === firstDelivery ? `Claude enviou o post para revisão (revisão ${a.revision})` : `Claude enviou a revisão ${a.revision}`,
        revision: a.revision,
        chips,
        quote: a.body ?? undefined,
        note: answered.length ? `Atende: ${answered.map((r) => `${r.target ?? "Geral"} (pedido de ${fmtShort(r.created_at)})`).join("; ")}` : undefined,
        changes: parseChanges(a.changes),
      });
    }
  }

  if (post.approvedAt) out.push({ key: "approved", at: post.approvedAt, actor: "sistema", title: "Marcado como aprovado, na fila de publicação", revision: post.revision });
  if (post.publishedAt) {
    out.push({
      key: "published",
      at: post.publishedAt,
      actor: "sistema",
      title: "Publicado no Instagram",
      ...(post.permalink ? { link: { href: post.permalink, label: "Ver no Instagram" } } : {}),
    });
  }
  (post.stories ?? []).forEach((st, i) => {
    if (st.status === "publicado" && st.publishedAt) out.push({ key: `story${i}`, at: st.publishedAt, actor: "sistema", title: `Story ${i + 1} publicado` });
    if (st.status === "erro") out.push({ key: `story${i}`, at: post.publishedAt ?? post.publishAt, actor: "sistema", title: `Story ${i + 1} falhou`, status: { label: st.error ?? "erro", tone: "erro" } });
  });
  for (const name of targetNames(post)) {
    const target = targetOf(post, name);
    const label = TARGET_LABELS[name];
    if (target?.status === "publicado" && target.publishedAt) {
      out.push({ key: name, at: target.publishedAt, actor: "sistema", title: `Publicado no ${label}`, ...(target.permalink ? { link: { href: target.permalink, label: `Ver no ${label}` } } : {}) });
    }
    if (target?.status === "erro") {
      out.push({ key: name, at: new Date(targetTime(post, name)).toISOString(), actor: "sistema", title: `${label} falhou`, status: { label: target.error ?? "erro", tone: "erro" } });
    }
  }
  if (post.mediaRemovedAt) out.push({ key: "removed", at: post.mediaRemovedAt, actor: "sistema", title: "Mídia apagada do release (cada rede guarda a dela)" });

  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.key.localeCompare(a.key));
}
