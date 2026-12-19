/**
 * The queue is every docs/marketing/posts/<kind>/<slug>/post.json; the folder also holds the kit (kit.md) and
 * the local media. The folder name is the post id.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SocialPostSchema, type SocialPost } from "./schema";

export const POSTS_ROOT = "docs/marketing/posts";

export interface QueueEntry {
  dir: string;
  file: string;
  post: SocialPost;
}

export function postFiles(root = POSTS_ROOT): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true })
    .filter((k) => k.isDirectory())
    .flatMap((k) =>
      readdirSync(join(root, k.name), { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(join(root, k.name, d.name, "post.json")))
        .map((d) => join(root, k.name, d.name, "post.json")),
    )
    .sort();
}

export function parsePostFile(file: string, raw: string): SocialPost {
  const parsed = SocialPostSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join(".") || "(raiz)"}: ${i.message}`).join("\n");
    throw new Error(`${file} inválido:\n${issues}`);
  }
  const folder = file.split("/").at(-2);
  if (parsed.data.id !== folder) throw new Error(`${file}: id "${parsed.data.id}" difere da pasta "${folder}"`);
  return parsed.data;
}

export function readQueue(root = POSTS_ROOT): QueueEntry[] {
  return postFiles(root).map((file) => ({
    file,
    dir: file.slice(0, -"/post.json".length),
    post: parsePostFile(file, readFileSync(file, "utf8")),
  }));
}

export function findPost(id: string, root = POSTS_ROOT): QueueEntry {
  const hit = readQueue(root).find((e) => e.post.id === id);
  if (!hit) throw new Error(`post "${id}" não encontrado em ${root}/*/*/post.json`);
  return hit;
}

export function writePost(file: string, post: SocialPost): void {
  // Validate before writing: the workflow commits whatever lands here.
  SocialPostSchema.parse(post);
  writeFileSync(file, `${JSON.stringify(post, null, 2)}\n`);
}

/**
 * Why a local post.json must not be acted on, given the same file on origin/main (19/12/2026: the panel approved and
 * published reel 05 while the local clone still had it pendente; a local `stage` would have pushed it back into the
 * queue). The panel and the publisher commit straight to GitHub, so the remote is ahead whenever it moved further:
 * published there, a newer revision, or approved there while still pendente here. A post new on this machine
 * (no remote copy) or a local revision ahead of the remote (staged, not pushed yet) is fine.
 */
export function staleLocal(local: SocialPost, remote: SocialPost | undefined): string | undefined {
  if (!remote) return undefined;
  const pull = "rode git pull --ff-only antes";
  if (remote.status === "publicado" && local.status !== "publicado") {
    return `${local.id} já foi publicado (${remote.permalink ?? remote.publishedAt ?? "no GitHub"}), mas a cópia local diz ${local.status}: ${pull}`;
  }
  if (remote.revision > local.revision) return `${local.id}: o GitHub está na revisão ${remote.revision} e a cópia local na ${local.revision}: ${pull}`;
  if (remote.revision === local.revision && remote.status !== local.status && local.status === "pendente") {
    return `${local.id}: no GitHub está ${remote.status} e na cópia local ${local.status}: ${pull}`;
  }
  return undefined;
}
