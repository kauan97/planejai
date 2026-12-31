/**
 * How a post's state reads in /admin, and when it should go out. The publisher runs only in the
 * posting windows (PUBLISH_RUNS_UTC; a test keeps it in step with publicar-social.yml) and GitHub often starts scheduled
 * runs late, so the estimate is a window: the first run at or after publishAt, up to GITHUB_DELAY_MINUTES later.
 */
import type { SocialPost } from "@/social/schema";
import { RESCHEDULE_TARGET, SCRIPT_TARGET, type Activity } from "./store";

/** 11h45–12h45 and 17h45–18h45 BRT, every 15 min (tech lead, 30/12/2026). */
export const PUBLISH_RUNS_UTC: readonly string[] = ["14:45", "15:00", "15:15", "15:30", "15:45", "20:45", "21:00", "21:15", "21:30", "21:45"];
export const GITHUB_DELAY_MINUTES = 30;

/** First publisher run at or after max(publishAt, now). */
export function nextPublishRun(publishAt: string, now: Date): Date {
  const t = new Date(Math.max(Date.parse(publishAt), now.getTime()));
  const run = new Date(t);
  run.setUTCSeconds(0, 0);
  for (let i = 0; i < 3 * 24 * 60; i++) {
    if (PUBLISH_RUNS_UTC.includes(run.toISOString().slice(11, 16)) && run.getTime() >= t.getTime() - 59_000) return run;
    run.setUTCMinutes(run.getUTCMinutes() + 1);
  }
  return run;
}

export function publishWindow(post: SocialPost, now: Date): { from: Date; to: Date } {
  const from = nextPublishRun(post.publishAt, now);
  return { from, to: new Date(from.getTime() + GITHUB_DELAY_MINUTES * 60_000) };
}

export type Tone = "revisar" | "claude" | "fila" | "ok" | "erro" | "andamento";
export type DisplayStatus = { label: string; tone: Tone; step: 0 | 1 | 2 };

/**
 * `decision`: the tech lead's latest approve / back tap within a few minutes (store.recentDecision); until the Action
 * commits, post.json still shows the old status, so the panel says it is on its way.
 */
export function displayStatus(post: SocialPost, decision: Activity | null, openRequests: number): DisplayStatus {
  if (post.status === "publicado") return { label: "Publicado", tone: "ok", step: 2 };
  if (post.status === "erro") return { label: "Erro na publicação", tone: "erro", step: 1 };
  if (post.status === "aprovado") {
    if (decision?.kind === "desaprovacao") return { label: "Voltando para revisão…", tone: "andamento", step: 1 };
    if (decision?.kind === "aprovacao" && decision.target === RESCHEDULE_TARGET && decision.body && Date.parse(decision.body) !== Date.parse(post.publishAt)) {
      return { label: "Mudando o horário…", tone: "andamento", step: 1 };
    }
    return { label: "Aguardando publicação", tone: "fila", step: 1 };
  }
  if (post.phase === "roteiro-ok") return { label: "Roteiro aprovado: versão final com a voz do Gemini", tone: "claude", step: 0 };
  if (decision?.kind === "aprovacao" && decision.revision === post.revision) {
    return { label: decision.target === SCRIPT_TARGET ? "Aprovando o roteiro…" : "Aprovando…", tone: "andamento", step: 0 };
  }
  if (openRequests > 0) return { label: "Em ajuste pelo Claude", tone: "claude", step: 0 };
  if (post.phase === "roteiro") return { label: "Roteiro e imagens: aguardando sua revisão", tone: "revisar", step: 0 };
  return { label: "Aguardando sua revisão", tone: "revisar", step: 0 };
}
