/**
 * roteirosc-cron (29/12/2026, docs/desenho-agendador-cloudflare.md): a separate Worker whose Cron Trigger dispatches
 * GitHub workflows on time, only inside the posting windows. GitHub's own `schedule` skips most runs (3–4 a day instead of 48 on 28–29/12), and the
 * local watcher (scripts/automation-watch.mjs) only covers it while the notebook is on.
 *
 * It only says "run now": each workflow decides by itself what is due (scripts/social-due.mjs), so an extra run
 * costs nothing and a missed one is caught 15 minutes later, inside the same window. Secret GITHUB_TOKEN: a fine-grained token limited to
 * kauan97/planejai with "Actions: read and write", nothing else.
 */

export const REPO = "kauan97/planejai";
export const REF = "main";

export type CronJob = { readonly cron: string; readonly workflow: string };

/**
 * Every cron here must be in workers/cron/wrangler.jsonc (index.test.ts checks both ways). Crons are in UTC (BRT + 3 h).
 * Tech lead, 30/12/2026: reels go out only between 11h45–12h15 and 17h45–18h15 BRT, so the publisher runs every
 * 15 min from 11h45 to 12h45 and from 17h45 to 18h45 (the window plus 30 min to retry), and never in between.
 * A story or another network due outside the windows waits for the next one.
 */
export const JOBS: readonly CronJob[] = [
  { cron: "45 14,20 * * *", workflow: "publicar-social.yml" },
  { cron: "*/15 15,21 * * *", workflow: "publicar-social.yml" },
];

export type CronEnv = { GITHUB_TOKEN?: string };
type FetchFn = (input: string, init: RequestInit) => Promise<Response>;
type Controller = { readonly cron: string; readonly scheduledTime: number };
type Ctx = { waitUntil(work: Promise<unknown>): void };

export type DispatchResult = { workflow: string; ok: boolean; status: number; detail?: string };

export function jobsFor(cron: string): CronJob[] {
  return JOBS.filter((job) => job.cron === cron);
}

export async function dispatch(workflow: string, token: string, fetchFn: FetchFn): Promise<DispatchResult> {
  const url = `https://api.github.com/repos/${REPO}/actions/workflows/${workflow}/dispatches`;
  try {
    const res = await fetchFn(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "roteirosc-cron",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: REF }),
    });
    if (res.status === 204) return { workflow, ok: true, status: 204 };
    // GitHub's error body is short JSON ({"message": ...}); keep the start only, never the request.
    return { workflow, ok: false, status: res.status, detail: (await res.text()).slice(0, 200) };
  } catch (err) {
    return { workflow, ok: false, status: 0, detail: err instanceof Error ? err.message : String(err) };
  }
}

export async function runCron(cron: string, env: CronEnv, fetchFn: FetchFn): Promise<DispatchResult[]> {
  const jobs = jobsFor(cron);
  if (!jobs.length) {
    console.error(`roteirosc-cron: nenhum job para o cron "${cron}"`);
    return [];
  }
  if (!env.GITHUB_TOKEN) {
    console.error("roteirosc-cron: falta o segredo GITHUB_TOKEN");
    return jobs.map((job) => ({ workflow: job.workflow, ok: false, status: 0, detail: "sem GITHUB_TOKEN" }));
  }
  const results = await Promise.all(jobs.map((job) => dispatch(job.workflow, env.GITHUB_TOKEN as string, fetchFn)));
  for (const r of results) {
    if (r.ok) console.log(`roteirosc-cron: ${r.workflow} disparado`);
    else console.error(`roteirosc-cron: ${r.workflow} falhou (${r.status}) ${r.detail ?? ""}`);
  }
  return results;
}

export default {
  scheduled(controller: Controller, env: CronEnv, ctx: Ctx): void {
    ctx.waitUntil(runCron(controller.cron, env, (input, init) => fetch(input, init)));
  },
  // No public surface: workers_dev and routes are off, this only answers if someone finds a way in.
  fetch(): Response {
    return new Response("Not found", { status: 404 });
  },
};
