/**
 * Where the panel reads the queue. Production: `main` on GitHub (github.ts). Local test (`next dev` with
 * ADMIN_QUEUE_LOCAL=<folder like docs/marketing/posts> in .dev.vars): straight from disk, and "Aprovar" only records
 * the review, never dispatching the real workflow (a local test must not publish on @roteiro_sc).
 */
import { readQueueFromGitHub, type QueueItem } from "./github";
import type { AdminEnv } from "./session";

export function localQueueRoot(env: AdminEnv): string | null {
  return process.env.NODE_ENV === "development" && env.ADMIN_QUEUE_LOCAL ? env.ADMIN_QUEUE_LOCAL : null;
}

export async function loadQueue(env: AdminEnv): Promise<QueueItem[]> {
  const root = localQueueRoot(env);
  if (root) {
    const [{ readFileSync }, { postFiles, parsePostFile }] = await Promise.all([import("node:fs"), import("@/social/queue")]);
    return postFiles(root).map((path) => {
      const id = path.split("/").at(-2)!;
      try {
        return { id, path, post: parsePostFile(path, readFileSync(path, "utf8")) };
      } catch (e) {
        return { id, path, post: null, problem: e instanceof Error ? e.message : String(e) };
      }
    });
  }
  if (!env.ADMIN_GITHUB_TOKEN) throw new Error("falta o segredo ADMIN_GITHUB_TOKEN");
  return readQueueFromGitHub(fetch, env.ADMIN_GITHUB_TOKEN);
}
