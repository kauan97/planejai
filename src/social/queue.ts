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
