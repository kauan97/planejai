/**
 * npm run social -- list            → the queue: id, status, publishAt, type
 * npm run social -- check <id>      → checks the local media against the API limits (no upload)
 * npm run social -- approve <id>    → check, fit the reel for the API, upload to the `social-media` release,
 *                                     status aprovado. Then commit and push only that post.json (CLAUDE.md).
 * npm run social -- publish         → (CI) publishes approved posts whose publishAt has come, and their stories
 *                                     delayMinutes after the post; exit 1 on any erro
 * npm run social -- health          → (CI) the token still reaches the account; exit 1 otherwise
 *
 * CI env: IG_ACCESS_TOKEN (secret, system user token), IG_USER_ID (variable), optional GRAPH_API_VERSION.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { GraphClient } from "./graph";
import { checkCover, checkImage, checkReel, checkStory, fileBytes, ffmpegPath, normalizeReel, probeFile, type Check } from "./media";
import { applyOutcome, applyStoryOutcome, dueStories, isDue, publishPost, publishStory, toIsoOffset } from "./publish";
import { findPost, readQueue, writePost, type QueueEntry } from "./queue";
import { isVideoFile, localMedia, type MediaSlot, type SocialPost } from "./schema";

const RELEASE_TAG = "social-media";
const GITHUB_LOGIN = "kauan97";
const ROOT = process.cwd();

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`falta a variável ${name}`);
  return v;
}

function client(): GraphClient {
  return new GraphClient({
    token: env("IG_ACCESS_TOKEN"),
    igUserId: env("IG_USER_ID"),
    ...(process.env.GRAPH_API_VERSION ? { version: process.env.GRAPH_API_VERSION } : {}),
  });
}

const gh = (...args: string[]) => execFileSync("gh", args, { encoding: "utf8" }).trim();

function list(): void {
  for (const { post } of readQueue()) {
    console.log(`${post.status.padEnd(9)} ${post.publishAt}  ${post.type.padEnd(8)} ${post.id}${post.error ? `  ← ${post.error}` : ""}`);
  }
}

/** Checks every local file; returns the files to upload (the reel replaced by its fitted copy). */
type Upload = { file: string; slot: MediaSlot; index?: number };

function check(entry: QueueEntry, opts: { fit: boolean }): { uploads: Upload[]; ok: boolean } {
  const ffmpeg = ffmpegPath(ROOT);
  const uploads: Upload[] = [];
  let ok = true;
  for (const { file, slot, index } of localMedia(entry.post)) {
    let path = join(entry.dir, file);
    let result: Check;
    const video = slot === "video" || (slot === "story" && isVideoFile(file));
    if (video && opts.fit) path = normalizeReel(ffmpeg, path, join(ROOT, ".cache/social", entry.post.id));
    if (slot === "story") result = checkStory(probeFile(ffmpeg, path), fileBytes(path), extname(path), video);
    else if (slot === "video") result = checkReel(probeFile(ffmpeg, path), fileBytes(path));
    else if (slot === "cover") result = checkCover(probeFile(ffmpeg, path), fileBytes(path), extname(path));
    else result = checkImage(probeFile(ffmpeg, path), fileBytes(path), extname(path));
    if (video) {
      if (!opts.fit) {
        // approve re-encodes the audio to 48 kHz, so the sample rate is not a blocker before it.
        const rate = result.errors.filter((e) => e.includes(" Hz "));
        result = { errors: result.errors.filter((e) => !rate.includes(e)), warnings: [...result.warnings, ...rate.map((e) => `${e}: o approve converte`)] };
      }
    }
    for (const w of result.warnings) console.log(`  aviso  ${file}: ${w}`);
    for (const e of result.errors) console.log(`  ERRO   ${file}: ${e}`);
    if (result.errors.length) ok = false;
    uploads.push({ file: path, slot, ...(index === undefined ? {} : { index }) });
  }
  if (entry.post.aiLabel === false && entry.post.type === "reel") console.log("  aviso  aiLabel false: a voz sintética pede o rótulo de IA");
  return { uploads, ok };
}

async function approve(id: string, now: Date): Promise<void> {
  const entry = findPost(id);
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado`);
  const login = gh("api", "user", "--jq", ".login");
  if (login !== GITHUB_LOGIN) throw new Error(`gh está logado como ${login}, não ${GITHUB_LOGIN}`);

  const { uploads, ok } = check(entry, { fit: true });
  if (!ok) throw new Error(`${id}: corrija os erros acima antes de aprovar`);

  const repo = gh("repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner");
  try {
    gh("release", "view", RELEASE_TAG, "--json", "tagName");
  } catch {
    gh("release", "create", RELEASE_TAG, "--prerelease", "--title", "Mídia do Instagram", "--notes", "Mídia aprovada para o @roteiro_sc (src/social). Não é uma versão do site.");
  }
  const uploaded: NonNullable<SocialPost["uploaded"]> = {};
  const stories = (entry.post.stories ?? []).map((st) => ({ ...st }));
  for (const { file, slot, index } of uploads) {
    // Asset names carry the post id so two posts never overwrite each other. `gh release upload file#x` only sets
    // a display label, so the file is copied under the asset name first.
    // The content hash makes every version a new URL: GitHub caches a 404 for a URL probed before the upload.
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
    const asset = `${id}-${hash}-${file.split("/").at(-1)}`.replace(/[^A-Za-z0-9._-]/g, "-");
    const staged = join(ROOT, ".cache/social", id, "upload", asset);
    mkdirSync(dirname(staged), { recursive: true });
    copyFileSync(file, staged);
    gh("release", "upload", RELEASE_TAG, staged, "--clobber");
    const url = `https://github.com/${repo}/releases/download/${RELEASE_TAG}/${asset}`;
    // The same check Meta will make: a public GET that follows the redirect.
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    if (!res.ok) throw new Error(`${asset} subiu mas a URL pública respondeu ${res.status}: ${url}`);
    if (slot === "video") uploaded.video = url;
    else if (slot === "cover") uploaded.cover = url;
    else if (slot === "story" && index !== undefined && stories[index]) stories[index].url = url;
    else (uploaded.images ??= []).push(url);
    console.log(`  subiu  ${asset}`);
  }
  const { error: _drop, ...rest } = entry.post;
  writePost(entry.file, { ...rest, status: "aprovado", uploaded, approvedAt: toIsoOffset(now), ...(stories.length ? { stories } : {}) } as SocialPost);
  console.log(`${id}: aprovado, sai a partir de ${entry.post.publishAt}. Falta o commit e o push de ${entry.file}.`);
  if (Date.parse(entry.post.publishAt) <= now.getTime()) console.log("  aviso  publishAt já passou: sai na próxima rodada do workflow");
}

async function publish(now: Date): Promise<number> {
  const due = readQueue().filter((e) => isDue(e.post, now) || dueStories(e.post, now).length > 0);
  if (!due.length) {
    console.log("Nenhum post vencido.");
    return 0;
  }
  const c = client();
  let failures = 0;
  const summary: string[] = [];
  for (const entry of due) {
    let post = entry.post;
    if (isDue(post, now)) {
      const outcome = await publishPost(c, post);
      post = applyOutcome(post, outcome, now);
      writePost(entry.file, post);
      if (outcome.kind === "error") {
        failures++;
        summary.push(`- **${post.id}**: erro: ${outcome.message}`);
      } else {
        const extra = outcome.kind === "already" ? " (já estava no ar)" : outcome.commentError ? ` (comentário falhou: ${outcome.commentError})` : "";
        summary.push(`- **${post.id}**: publicado ${outcome.permalink ?? outcome.mediaId}${extra}`);
      }
    }
    // With delayMinutes 0 the story goes in the same run; otherwise a later run picks it up.
    for (const i of dueStories(post, now)) {
      const outcome = await publishStory(c, post.stories![i]!);
      post = applyStoryOutcome(post, i, outcome, now);
      writePost(entry.file, post);
      if (outcome.kind === "error") failures++;
      summary.push(`- **${post.id}** story ${i + 1}: ${outcome.kind === "error" ? `erro: ${outcome.message}` : `publicado ${outcome.mediaId}`}`);
    }
  }
  const text = summary.join("\n");
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return failures ? 1 : 0;
}

async function health(): Promise<number> {
  const c = client();
  const acc = await c.account();
  const quota = await c.publishingQuota().catch(() => undefined);
  console.log(`Token ok: @${acc.username} (${acc.id})${quota ? `, ${quota.quotaUsage}/${quota.quotaTotal ?? "?"} posts nas últimas 24 h` : ""}`);
  return 0;
}

async function main(): Promise<number> {
  const [cmd, arg] = process.argv.slice(2);
  const now = new Date();
  switch (cmd) {
    case "list":
      list();
      return 0;
    case "check": {
      if (!arg) throw new Error("uso: social check <id>");
      return check(findPost(arg), { fit: false }).ok ? 0 : 1;
    }
    case "approve":
      if (!arg) throw new Error("uso: social approve <id>");
      await approve(arg, now);
      return 0;
    case "publish":
      return publish(now);
    case "health":
      return health();
    default:
      throw new Error("uso: social list | check <id> | approve <id> | publish | health");
  }
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
