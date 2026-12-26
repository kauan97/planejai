/**
 * The admin panel reads the Instagram queue straight from `main` on GitHub (the Worker has no repo files) and
 * approves by dispatching aprovar-social.yml. Token: fine-grained, this repo only, Actions read/write and Contents read.
 */
import { SocialPostSchema, type SocialPost } from "@/social/schema";

export const REPO_OWNER = "kauan97";
export const REPO_NAME = "planejai";
export const POSTS_ROOT = "docs/marketing/posts";
export const APPROVE_WORKFLOW = "aprovar-social.yml";

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

export type QueueItem = { id: string; path: string; post: SocialPost | null; problem?: string };

export class GitHubError extends Error {}

function headers(token: string): Record<string, string> {
  return {
    authorization: `Bearer ${token}`,
    accept: "application/vnd.github+json",
    "x-github-api-version": "2022-11-28",
    "user-agent": "roteirosc-admin",
  };
}

async function graphql<T>(fetchImpl: Fetch, token: string, query: string): Promise<T> {
  const res = await fetchImpl("https://api.github.com/graphql", { method: "POST", headers: { ...headers(token), "content-type": "application/json" }, body: JSON.stringify({ query }) });
  const json = (await res.json().catch(() => null)) as { data?: T; errors?: { message: string }[] } | null;
  if (!res.ok || !json?.data) throw new GitHubError(`GitHub ${res.status}: ${json?.errors?.map((e) => e.message).join("; ") ?? "sem resposta"}`);
  return json.data;
}

type Entry = { name: string; object?: { entries?: Entry[] } | null };

/** Paths of every <kind>/<id>/post.json under POSTS_ROOT. */
export function postPaths(root: Entry[]): string[] {
  const out: string[] = [];
  for (const kind of root) {
    for (const post of kind.object?.entries ?? []) {
      if ((post.object?.entries ?? []).some((f) => f.name === "post.json")) out.push(`${POSTS_ROOT}/${kind.name}/${post.name}/post.json`);
    }
  }
  return out.sort();
}

const quote = (s: string) => JSON.stringify(s);

/** Two GraphQL requests, whatever the queue size: the folder tree, then every post.json text by alias. */
export async function readQueueFromGitHub(fetchImpl: Fetch, token: string, ref = "main"): Promise<QueueItem[]> {
  const repo = `repository(owner: ${quote(REPO_OWNER)}, name: ${quote(REPO_NAME)})`;
  const tree = await graphql<{ repository: { object: { entries?: Entry[] } | null } }>(
    fetchImpl,
    token,
    `query { ${repo} { object(expression: ${quote(`${ref}:${POSTS_ROOT}`)}) { ... on Tree { entries { name object { ... on Tree { entries { name object { ... on Tree { entries { name } } } } } } } } } } }`,
  );
  const paths = postPaths(tree.repository.object?.entries ?? []);
  if (!paths.length) return [];
  const fields = paths.map((p, i) => `p${i}: object(expression: ${quote(`${ref}:${p}`)}) { ... on Blob { text } }`).join(" ");
  const blobs = await graphql<{ repository: Record<string, { text?: string | null } | null> }>(fetchImpl, token, `query { ${repo} { ${fields} } }`);
  return paths.map((path, i) => {
    const id = path.split("/").at(-2)!;
    const text = blobs.repository[`p${i}`]?.text;
    if (!text) return { id, path, post: null, problem: "post.json vazio ou ilegível" };
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { id, path, post: null, problem: "post.json não é JSON válido" };
    }
    const parsed = SocialPostSchema.safeParse(raw);
    if (!parsed.success) return { id, path, post: null, problem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
    if (parsed.data.id !== id) return { id, path, post: null, problem: `id "${parsed.data.id}" diferente da pasta` };
    return { id, path, post: parsed.data };
  });
}

/** aprovar: pendente → aprovado. voltar: aprovado (not published yet) → pendente, out of the publishing queue.
 * excluir: a post not published yet is deleted, folder and release media (tech lead, 25/12/2026). */
export type Decision = "aprovar" | "voltar" | "reagendar" | "roteiro" | "excluir";

/** `publishAt`: the time picked in the panel (aprovar: optional, left out keeps the post's own; reagendar: required). */
export async function dispatchDecision(fetchImpl: Fetch, token: string, id: string, revision: number, acao: Decision, publishAt?: string): Promise<void> {
  const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${APPROVE_WORKFLOW}/dispatches`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { ...headers(token), "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs: { id, revision: String(revision), acao, ...(publishAt ? { quando: publishAt } : {}) } }),
  });
  if (res.status !== 204) throw new GitHubError(`o GitHub recusou o disparo (${res.status}): ${(await res.text()).slice(0, 200)}`);
}

/** A run of aprovar-social.yml, found by its run-name "<acao> <id> r<revision>". */
export type DecisionRun = { acao: Decision; id: string; revision: number; state: "andamento" | "ok" | "falhou"; url: string; createdAt: string };

export function parseDecisionRun(run: { display_title?: string; status?: string; conclusion?: string | null; html_url?: string; created_at?: string }): DecisionRun | null {
  const m = /^(aprovar|voltar|reagendar|roteiro|excluir) ([a-z0-9-]+) r(\d+)$/.exec(run.display_title ?? "");
  if (!m) return null;
  const state = run.status !== "completed" ? "andamento" : run.conclusion === "success" ? "ok" : "falhou";
  return { acao: m[1] as Decision, id: m[2]!, revision: Number(m[3]), state, url: run.html_url ?? "", createdAt: run.created_at ?? "" };
}

/** The latest approve/back runs (one request), newest first. */
export async function decisionRuns(fetchImpl: Fetch, token: string): Promise<DecisionRun[]> {
  const res = await fetchImpl(`https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${APPROVE_WORKFLOW}/runs?per_page=20`, { headers: headers(token) });
  if (!res.ok) throw new GitHubError(`GitHub ${res.status} ao ler as execuções`);
  const json = (await res.json()) as { workflow_runs?: Parameters<typeof parseDecisionRun>[0][] };
  return (json.workflow_runs ?? []).map(parseDecisionRun).filter((r): r is DecisionRun => r !== null);
}

export const REPLY_WORKFLOW = "responder-social.yml";

/** "Enviar" in /admin/comentarios: responder-social.yml reads the draft from D1 (its text never goes in the public run). */
export async function dispatchReply(fetchImpl: Fetch, token: string, draftId: number): Promise<void> {
  const url = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/actions/workflows/${REPLY_WORKFLOW}/dispatches`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: { ...headers(token), "content-type": "application/json" },
    body: JSON.stringify({ ref: "main", inputs: { rascunho: String(draftId) } }),
  });
  if (res.status !== 204) throw new GitHubError(`o GitHub recusou o disparo (${res.status}): ${(await res.text()).slice(0, 200)}`);
}
