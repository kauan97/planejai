/**
 * npm run social -- list            → the queue: id, status, publishAt, type
 * npm run social -- check <id>      → checks the local media against the API limits (no upload)
 * npm run social -- cupom <id>      → the coupon text for the caption and the first comment, per sight the post names
 * npm run social -- stage <id> [--nota "o que mudou"]
 *                                   → check, fit the video for the API, upload to the `social-media` release; stays
 *                                     pendente (preview in /admin). Then commit and push only that post.json.
 * npm run social -- approve <id> [--revision N] [--at <ISO -03:00>]
 *                                   → status aprovado (stages first when run locally). CI: aprovar-social.yml.
 * npm run social -- roteiro-ok <id> --revision N
 *                                   → (CI: aprovar-social.yml, acao roteiro) first review of an automatic reel:
 *                                     phase roteiro → roteiro-ok, the Claude renders the Gemini voice next
 * npm run social -- final <id> [--nota "..."] → (local) after the Gemini render: checks the script is the approved
 *                                     one, phase final, stage and approve (docs/desenho-reels-automaticos.md)
 * npm run social -- revisar <id> --local [--nota "..."] → local panel test: a delivery without upload
 * npm run social -- reschedule <id> --at <ISO -03:00> [--revision N] → new time for an approved post (CI: acao reagendar)
 * npm run social -- unapprove <id> [--revision N] → aprovado back to pendente (CI: aprovar-social.yml, acao voltar)
 * npm run social -- pedidos [--local] → open change requests written in /admin (remote D1, via wrangler; --local: dev)
 * npm run social -- cleanup         → (CI) deletes the release copies of posts out with every story resolved
 * npm run social -- publish         → (CI) publishes approved posts whose publishAt has come, and their stories
 *                                     delayMinutes after the post; exit 1 on any erro
 * npm run social -- retry <id> youtube|facebook|tiktok → opens a failed network again; commit and push the post.json
 * npm run social -- youtube-cover <id> → (CI, capa-youtube.yml) sends the post's cover to its Short again, video untouched
 * npm run social -- health          → (CI) the tokens still reach the accounts; exit 1 otherwise
 * npm run social -- radar           → (CI, radar-social.yml) unanswered comments + radar into D1 (docs/desenho-radar-instagram.md)
 * npm run social -- insights        → (CI, insights-social.yml) daily snapshot of the reels and the account into D1 (docs/desenho-metricas-instagram.md)
 * npm run social -- inbox [--local] → "atende o radar": comments and radar posts still without a draft (remote D1)
 * npm run social -- drafts push <arquivo.json> [--local] → the Claude's drafts into /admin/comentarios
 * npm run social -- reply <id>      → (CI, responder-social.yml) sends a reply the tech lead tapped "Enviar" on
 * npm run social -- comments-fetch <post id> → (CI, comentarios-social.yml) every comment of a published post into D1
 * npm run social -- comments <post id> [--keep] [--local] → prints them (text only) and deletes them from D1
 *
 * CI env: IG_ACCESS_TOKEN (secret, system user token), IG_USER_ID (variable), optional GRAPH_API_VERSION.
 * YouTube: YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (secrets written by npm run youtube:login).
 * TikTok, through Buffer: BUFFER_API_KEY.
 * Facebook: FB_ACCESS_TOKEN (system user roteirosc-publisher, pages_* permissions).
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { dumpRows, dumpSql } from "./comments";
import { DraftsFileSchema, draftsSql } from "./drafts";
import { BufferClient } from "./buffer";
import { FacebookClient } from "./facebook";
import { GraphClient, GraphError } from "./graph";
import { collectInsights, insightsSql } from "./insights";
import { collect as collectRadar, ingestSql, RADAR_CONFIG, RadarConfigSchema, sql } from "./radar";
import { checkCover, checkImage, checkReel, checkStory, fileBytes, ffmpegPath, normalizeReel, probeFile, type Check } from "./media";
import { applyOutcome, applyStoryOutcome, applyTargetOutcome, dueStories, dueTargets, isDue, publishFacebook, publishPost, publishStory, publishTiktok, publishYoutube, retryTarget, toIsoOffset, youtubeCoverOf, type TargetOutcome } from "./publish";
import { findPost, parsePostFile, POSTS_ROOT, readQueue, staleLocal, writePost, type QueueEntry } from "./queue";
import { diffPost, isAssetOf } from "./revision";
import { backToScriptReview, firstCommentProblem, isVideoFile, localMedia, mediaDone, openTargets, reviewHash, scriptHash, TARGET_LABELS, TARGET_NAMES, targetProblem, uploadedComplete, type MediaSlot, type SocialPost, type TargetName } from "./schema";
import { nextTargetSlot, withTargetTime } from "./target-queue";
import { couponPacing, couponTexts, sightsIn, ticketProblem } from "./ticket-gate";
import { validTickets } from "../prototype/ticket-list";
import { ticketDay } from "../prototype/tickets";
import { shortsUrl, YoutubeClient } from "./youtube";

const RELEASE_TAG = "social-media";
const GITHUB_LOGIN = "kauan97";
const ROOT = process.cwd();
/** SOCIAL_POSTS_ROOT: another queue folder, for the local panel test (.cache/admin-teste/posts). */
const QUEUE_ROOT = process.env.SOCIAL_POSTS_ROOT ?? POSTS_ROOT;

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

function youtube(): YoutubeClient {
  return new YoutubeClient({ clientId: env("YT_CLIENT_ID"), clientSecret: env("YT_CLIENT_SECRET"), refreshToken: env("YT_REFRESH_TOKEN") });
}

function facebook(): FacebookClient {
  return new FacebookClient({ token: env("FB_ACCESS_TOKEN") });
}

function buffer(): BufferClient {
  return new BufferClient({ key: env("BUFFER_API_KEY") });
}

const PUBLISHERS: Record<TargetName, (post: SocialPost) => Promise<TargetOutcome>> = {
  youtube: async (post) => publishYoutube(youtube(), download, post),
  facebook: async (post) => publishFacebook(facebook(), download, post),
  tiktok: async (post) => publishTiktok(buffer(), download, post),
};

/** A release asset, in memory: a reel is under 100 MB. */
async function download(url: string): Promise<Uint8Array<ArrayBuffer>> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`a mídia do release respondeu ${res.status}: ${url}`);
  return new Uint8Array(await res.arrayBuffer());
}

/** Shorts take vertical videos of up to 3 minutes; a longer one would go out as a normal video. */
const SHORTS_MAX_S = 180;

const gh = (...args: string[]) => execFileSync("gh", args, { encoding: "utf8" }).trim();

function list(): void {
  for (const { file, post } of readQueue(QUEUE_ROOT)) {
    const stale = staleLocal(post, remotePost(file));
    console.log(`${post.status.padEnd(9)} ${post.publishAt}  ${post.type.padEnd(8)} ${post.id}${post.error ? `  ← ${post.error}` : ""}${stale ? `  ⚠ ${stale}` : ""}`);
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
    const video = slot === "video" || slot === "neutral" || (slot === "story" && isVideoFile(file));
    if (video && opts.fit) path = normalizeReel(ffmpeg, path, join(ROOT, ".cache/social", entry.post.id));
    if (slot === "story") result = checkStory(probeFile(ffmpeg, path), fileBytes(path), extname(path), video);
    else if (slot === "video" || slot === "neutral") {
      const probe = probeFile(ffmpeg, path);
      result = checkReel(probe, fileBytes(path));
      if (probe.durationS > SHORTS_MAX_S && openTargets(entry.post).length > 0) result.errors.push(`${probe.durationS.toFixed(1)} s (o Shorts vai até ${SHORTS_MAX_S} s)`);
    }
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
  for (const problem of [firstCommentProblem(entry.post), targetProblem(entry.post), ticketProblem(entry.post)]) {
    if (!problem) continue;
    console.log(`  ERRO   post.json: ${problem}`);
    ok = false;
  }
  const pacing = couponPacing(entry.post, readQueue(QUEUE_ROOT).map((e) => e.post));
  if (pacing) console.log(`  aviso  ${pacing}`);
  return { uploads, ok };
}

const inCi = () => process.env.GITHUB_ACTIONS === "true";

/**
 * The same post.json on origin/main, fetched once per run (local runs only: CI checks out main itself). The panel
 * approves and the publisher marks publicado straight on GitHub, so a clone that was not pulled lags behind.
 */
let fetched = false;
function remotePost(file: string): SocialPost | undefined {
  if (inCi() || QUEUE_ROOT !== POSTS_ROOT) return undefined;
  if (!fetched) {
    execFileSync("git", ["fetch", "-q", "origin", "main"], { cwd: ROOT, stdio: "ignore" });
    fetched = true;
  }
  let raw: string;
  try {
    raw = execFileSync("git", ["show", `origin/main:${file.startsWith(ROOT) ? file.slice(ROOT.length + 1) : file}`], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return undefined; // not on GitHub yet
  }
  return parsePostFile(file, raw);
}

/** findPost, refusing a local copy that GitHub has moved past (published, approved or revised there). */
function freshPost(id: string): QueueEntry {
  const entry = findPost(id, QUEUE_ROOT);
  const stale = staleLocal(entry.post, remotePost(entry.file));
  if (stale) throw new Error(stale);
  return entry;
}


function postUrls(post: SocialPost): string[] {
  const u = post.uploaded ?? {};
  return [u.video, u.cover, u.neutral, ...(u.images ?? []), ...(post.stories ?? []).map((st) => st.url)].filter((x): x is string => Boolean(x));
}

/** The same check Meta will make: a public GET that follows the redirect. */
async function checkPublic(urls: string[]): Promise<void> {
  for (const url of urls) {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    if (!res.ok) throw new Error(`a URL pública respondeu ${res.status}: ${url}`);
  }
}

function ensureGh(): string {
  const login = gh("api", "user", "--jq", ".login");
  if (login !== GITHUB_LOGIN) throw new Error(`gh está logado como ${login}, não ${GITHUB_LOGIN}`);
  return gh("repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner");
}

function deleteAssets(names: string[]): void {
  for (const name of names) {
    try {
      gh("release", "delete-asset", RELEASE_TAG, name, "--yes");
      console.log(`  apagou ${name}`);
    } catch (e) {
      // Already gone is fine: cleanup may run twice.
      if (!String(e instanceof Error ? e.message : e).includes("not found")) throw e;
    }
  }
}

/** Remote D1, through wrangler (local runs only; the panel writes there). */
function d1<T>(sql: string): T[] {
  // `pedidos --local`: the D1 copy of `npm run dev`, for tests of the panel.
  const where = process.argv.includes("--local") ? "--local" : "--remote";
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--json", "--command", sql], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  return (JSON.parse(out) as { results: T[] }[])[0]?.results ?? [];
}

/**
 * Check, fit the video for the API, upload to the release and fill `uploaded`, keeping the post pendente: the
 * preview in /admin plays these URLs. Replaced media leaves the release. Media or text that changed since the last stage (reviewHash) makes revision + 1 and closes the change
 * requests of the older revisions. An approved post goes back to pendente.
 */
async function stage(id: string): Promise<SocialPost> {
  const entry = freshPost(id);
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado`);
  const repo = ensureGh();
  const { uploads, ok } = check(entry, { fit: true });
  if (!ok) throw new Error(`${id}: corrija os erros acima antes de subir`);

  try {
    gh("release", "view", RELEASE_TAG, "--json", "tagName");
  } catch {
    gh("release", "create", RELEASE_TAG, "--prerelease", "--title", "Mídia do Instagram", "--notes", "Mídia dos posts do @roteiro_sc (src/social). Não é uma versão do site.");
  }
  const before = postUrls(entry.post);
  const uploaded: NonNullable<SocialPost["uploaded"]> = {};
  const stories = (entry.post.stories ?? []).map((st) => ({ ...st }));
  for (const { file, slot, index } of uploads) {
    // Asset names carry the post id so two posts never overwrite each other. `gh release upload file#x` only sets
    // a display label, so the file is copied under the asset name first.
    // The content hash makes every version a new URL: GitHub caches a 404 for a URL probed before the upload.
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8);
    const asset = `${id}-${hash}-${file.split("/").at(-1)}`.replace(/[^A-Za-z0-9._-]/g, "-");
    const url = `https://github.com/${repo}/releases/download/${RELEASE_TAG}/${asset}`;
    if (!before.includes(url)) {
      const staged = join(ROOT, ".cache/social", id, "upload", asset);
      mkdirSync(dirname(staged), { recursive: true });
      copyFileSync(file, staged);
      gh("release", "upload", RELEASE_TAG, staged, "--clobber");
      console.log(`  subiu  ${asset}`);
    }
    await checkPublic([url]);
    if (slot === "video") uploaded.video = url;
    else if (slot === "cover") uploaded.cover = url;
    else if (slot === "neutral") uploaded.neutral = url;
    else if (slot === "story" && index !== undefined && stories[index]) stories[index].url = url;
    else (uploaded.images ??= []).push(url);
  }
  const { error: _e, approvedAt: _a, ...rest } = entry.post;
  const reset = backToScriptReview(rest as SocialPost);
  if (reset.phase !== entry.post.phase) console.log(`  aviso  ${id}: as falas ou as fotos mudaram depois da sua aprovação; volta para a revisão do roteiro`);
  const post = finishRevision(entry, { ...reset, status: "pendente", uploaded, ...(stories.length ? { stories } : {}) } as SocialPost);
  // The replaced media stays in the release until the post is out: the history shows it next to the new one.
  // `cleanup` deletes every asset of the post (prefix "<id>-") at the end.
  console.log(`Falta o commit e o push de ${entry.file}; a prévia fica em /admin/post/${id}.`);
  return post;
}


/** --at of `approve`: the time picked in the panel, always in Brasília time (the workflow checks the same pattern). */
const SCHEDULE_AT = /^20\d{2}-[01]\d-[0-3]\dT[0-2]\d:[0-5]\d:00-03:00$/;

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

/** The version the tech lead last saw: a snapshot per revision (written below), else the committed post.json. */
function previousVersion(entry: QueueEntry): SocialPost | undefined {
  const snap = join(ROOT, ".cache/social", entry.post.id, "revisoes", `${entry.post.revision}.json`);
  try {
    return parsePostFile(entry.file, existsSync(snap) ? readFileSync(snap, "utf8") : execFileSync("git", ["show", `HEAD:${entry.file}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  } catch {
    return undefined;
  }
}

/**
 * Ends a Claude delivery: media or text that changed since the revision on show (reviewHash) makes revision + 1, so an
 * approval of the old one is refused; the delivery goes to the panel's history and bell (with --nota, what was done),
 * and the requests of older revisions are closed as answered by it.
 */
function finishRevision(entry: QueueEntry, draft: SocialPost): SocialPost {
  const contentHash = reviewHash(draft);
  const first = entry.post.contentHash === undefined;
  const changed = !first && entry.post.contentHash !== contentHash;
  const revision = changed ? entry.post.revision + 1 : entry.post.revision;
  const previous = changed ? previousVersion(entry) : undefined;
  const post = { ...draft, revision, contentHash } as SocialPost;
  writePost(entry.file, post);
  const snap = join(ROOT, ".cache/social", post.id, "revisoes", `${revision}.json`);
  mkdirSync(dirname(snap), { recursive: true });
  writeFileSync(snap, `${JSON.stringify(post, null, 2)}\n`);
  if (!first && !changed) {
    console.log(`${post.id}: nada mudou desde a revisão ${revision}`);
    return post;
  }
  const changes = previous ? diffPost(previous, post) : [];
  const parts = changes.map((c) => c.part);
  const note = flag("--nota");
  // A new revision tells what was done (tech lead's review, 18/12/2026): the history shows the note next to the diff.
  if (changed && !note) console.log("  aviso  revisão sem --nota: o histórico vai mostrar só o que mudou, sem explicar");
  const now = new Date().toISOString();
  try {
    d1(
      `INSERT INTO social_activity (post_id, revision, actor, kind, target, body, changes, created_at) VALUES (${sql(post.id)}, ${revision}, 'claude', ${sql(first ? "criado" : "revisao")}, ${sql(parts.join(", ") || null)}, ${sql(note ?? null)}, ${sql(changes.length ? JSON.stringify(changes) : null)}, ${sql(now)})`,
    );
    if (changed) {
      d1(`UPDATE social_activity SET resolved_at = ${sql(now)}, resolved_revision = ${revision} WHERE post_id = ${sql(post.id)} AND kind = 'alteracao' AND revision < ${revision} AND resolved_at IS NULL`);
    }
  } catch {
    console.log("  aviso  não consegui gravar o histórico no D1 (wrangler); o painel não vai avisar desta revisão");
  }
  console.log(`${post.id}: pendente, revisão ${revision}${first ? " (primeira)" : ` (nova: ${parts.join(", ") || "mudança"})`}`);
  return post;
}

/**
 * Local panel test only (ADMIN_QUEUE_LOCAL): a delivery without upload, for a post edited on disk.
 * In production every delivery goes through `stage`, which also uploads the media that changed.
 */
function revise(id: string): void {
  if (!process.argv.includes("--local")) throw new Error("revisar é só para o teste local (--local); em produção use stage");
  const entry = findPost(id, QUEUE_ROOT);
  finishRevision(entry, entry.post);
}

/**
 * Approve the staged revision. In CI (aprovar-social.yml, from the panel) the media must already be staged and
 * `revision` must still be the current one; locally ("post X aprovado" in the chat) it stages first when needed.
 */
async function approve(id: string, now: Date, revision?: number, publishAt?: string): Promise<void> {
  let entry = freshPost(id);
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado`);
  if (revision !== undefined && revision !== entry.post.revision) {
    throw new Error(`${id}: a revisão aprovada (${revision}) não é mais a atual (${entry.post.revision}); abra o painel de novo`);
  }
  if (entry.post.status === "aprovado") {
    console.log(`${id}: já estava aprovado (revisão ${entry.post.revision})`);
    return;
  }
  if (entry.post.phase === "roteiro") throw new Error(`${id}: é a versão de roteiro (voz grátis); aprove o roteiro (roteiro-ok) e o Claude faz a final`);
  if (entry.post.phase === "roteiro-ok") throw new Error(`${id}: o roteiro foi aprovado e a versão final ainda não saiu (social final)`);
  if (!uploadedComplete(entry.post)) {
    if (inCi()) throw new Error(`${id}: a mídia ainda não subiu (o Claude precisa rodar social stage)`);
    await stage(id);
    entry = findPost(id, QUEUE_ROOT);
  }
  await checkPublic(postUrls(entry.post));
  const { error: _drop, ...rest } = entry.post;
  let approved = { ...rest, status: "aprovado", approvedAt: toIsoOffset(now) } as SocialPost;
  // The time picked in the panel's approve dialog. The tech lead chose it, so it is not a new revision: the hash follows.
  if (publishAt && publishAt !== entry.post.publishAt) {
    approved = { ...approved, publishAt };
    if (approved.contentHash) approved = { ...approved, contentHash: reviewHash(approved) };
    entry = { ...entry, post: approved };
  }
  const slot = nextTargetSlot(approved, readQueue(QUEUE_ROOT).map((e) => e.post));
  if (slot) {
    approved = withTargetTime(approved, slot);
    console.log(`${id}: as outras redes têm fila; lá sai em ${slot}`);
  }
  writePost(entry.file, approved);
  console.log(`${id}: aprovado (revisão ${entry.post.revision}), sai a partir de ${entry.post.publishAt}.`);
  if (Date.parse(entry.post.publishAt) <= now.getTime()) console.log("  aviso  publishAt já passou: sai na próxima rodada do workflow");
}

/**
 * "Aprovar roteiro e imagens" in /admin (aprovar-social.yml, acao roteiro): the first review of an automatic reel.
 * The revision must still be the one he saw; the post stays pendente until `social final`.
 */
function approveScript(id: string, now: Date, revision?: number): void {
  const entry = freshPost(id);
  const post = entry.post;
  if (post.phase !== "roteiro" || !post.script) {
    console.log(`${id}: não está na revisão de roteiro (${post.phase ?? "post sem fases"})`);
    return;
  }
  if (revision !== undefined && revision !== post.revision) throw new Error(`${id}: a revisão aprovada (${revision}) não é mais a atual (${post.revision}); abra o painel de novo`);
  if (post.contentHash && reviewHash(post) !== post.contentHash) throw new Error(`${id}: o post mudou depois do último stage`);
  let next = { ...post, phase: "roteiro-ok", scriptApproved: { hash: scriptHash(post.script), revision: post.revision, at: toIsoOffset(now) } } as SocialPost;
  // He chose it, so it is not a new revision: the hash follows (as in reschedule).
  if (next.contentHash) next = { ...next, contentHash: reviewHash(next) };
  writePost(entry.file, next);
  console.log(`${id}: roteiro e imagens aprovados (revisão ${post.revision}); falta a versão final com a voz Gemini`);
}

/**
 * After the Gemini render of an approved script: same lines and photos (scriptHash), phase final, stage (new media,
 * revision + 1) and approve, so it goes out at publishAt without a second tap (tech lead, 24/12/2026). He can still
 * take it out of the queue in /admin.
 */
async function finalize(id: string, now: Date): Promise<void> {
  const entry = freshPost(id);
  const post = entry.post;
  if (post.phase !== "roteiro-ok" || !post.script || !post.scriptApproved) throw new Error(`${id}: o roteiro não está aprovado (${post.phase ?? "post sem fases"})`);
  if (post.scriptApproved.hash !== scriptHash(post.script)) throw new Error(`${id}: as falas ou as fotos mudaram depois da aprovação; rode social stage para voltar à revisão do roteiro`);
  writePost(entry.file, { ...post, phase: "final" } as SocialPost);
  await stage(id);
  await approve(id, now);
}

/**
 * "Voltar para revisão" in /admin (aprovar-social.yml, acao voltar): an approved post that has not gone out yet goes
 * back to pendente, out of the publishing queue. Same concurrency group as the publisher, so it never races a publish.
 */
function unapprove(id: string, revision?: number): void {
  const entry = freshPost(id);
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado: não dá mais para voltar`);
  if (entry.post.status !== "aprovado") {
    console.log(`${id}: não estava na fila de publicação (${entry.post.status})`);
    return;
  }
  if (revision !== undefined && revision !== entry.post.revision) throw new Error(`${id}: a revisão mudou (${entry.post.revision}); abra o painel de novo`);
  const { approvedAt: _a, ...rest } = entry.post;
  writePost(entry.file, { ...rest, status: "pendente" } as SocialPost);
  console.log(`${id}: de volta para revisão, fora da fila de publicação`);
}

/**
 * "Mudar horário" in /admin (aprovar-social.yml, acao reagendar): an approved post not out yet gets the time the tech
 * lead picked. Same concurrency group as the publisher. Not a new revision: he chose it, so the hash follows.
 */
function reschedule(id: string, publishAt: string, revision?: number): void {
  const entry = freshPost(id);
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado: não dá mais para mudar o horário`);
  if (entry.post.status !== "aprovado") throw new Error(`${id}: não está na fila de publicação (${entry.post.status}); aprove com --at`);
  if (revision !== undefined && revision !== entry.post.revision) throw new Error(`${id}: a revisão mudou (${entry.post.revision}); abra o painel de novo`);
  let post = { ...entry.post, publishAt } as SocialPost;
  if (post.contentHash) post = { ...post, contentHash: reviewHash(post) };
  writePost(entry.file, post);
  console.log(`${id}: horário mudado de ${entry.post.publishAt} para ${publishAt}`);
}

/** "Excluir" in /admin (tech lead, 25/12/2026): a post not published yet goes away, its folder and every release copy.
 * Running twice is fine: the second run finds nothing. */
function remove(id: string, revision?: number): void {
  const entry = readQueue(QUEUE_ROOT).find((e) => e.post.id === id);
  if (!entry) {
    console.log(`${id}: não está mais na fila; nada a apagar`);
    return;
  }
  if (entry.post.status === "publicado") throw new Error(`${id} já foi publicado: não dá para excluir`);
  if (revision !== undefined && revision !== entry.post.revision) throw new Error(`${id}: a revisão mudou (${entry.post.revision}); abra o painel de novo`);
  const assets = gh("release", "view", RELEASE_TAG, "--json", "assets", "--jq", ".assets[].name").split("\n").filter(Boolean);
  deleteAssets(assets.filter((a) => isAssetOf(a, id)));
  rmSync(entry.dir, { recursive: true, force: true });
  console.log(`${id}: excluído (pasta e mídia)`);
}

/** Deletes the release copies of posts that are out with every story resolved (tech lead, 17/12/2026). */
function cleanup(now: Date): number {
  const done = readQueue(QUEUE_ROOT).filter((e) => mediaDone(e.post, now) && !e.post.mediaRemovedAt);
  if (!done.length) {
    console.log("Nenhuma mídia para apagar.");
    return 0;
  }
  const assets = gh("release", "view", RELEASE_TAG, "--json", "assets", "--jq", ".assets[].name").split("\n").filter(Boolean);
  for (const entry of done) {
    console.log(`${entry.post.id}:`);
    // Every version ever staged, not only the published one.
    deleteAssets(assets.filter((a) => isAssetOf(a, entry.post.id)));
    writePost(entry.file, { ...entry.post, mediaRemovedAt: toIsoOffset(now) });
  }
  return 0;
}

/** Open change requests from /admin, for the Claude to work on ("atende o painel"). */
function requests(): number {
  const rows = d1<{ post_id: string; revision: number; target: string | null; body: string | null; created_at: string }>(
    "SELECT post_id, revision, target, body, created_at FROM social_activity WHERE kind = 'alteracao' AND resolved_at IS NULL ORDER BY post_id, id",
  );
  if (!rows.length) {
    console.log("Nenhum pedido aberto.");
    return 0;
  }
  for (const r of rows) console.log(`${r.post_id} (revisão ${r.revision}) · ${r.target ?? "geral"} · ${r.created_at.slice(0, 16)}\n  ${r.body ?? ""}`);
  return 0;
}

/** Many statements, or text from outside, go through a file (no argv limit). Values are escaped by radar.ts sql(). */
function d1File(statements: string): void {
  const dir = join(ROOT, ".cache/social");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `d1-${process.pid}-${Date.now()}.sql`);
  writeFileSync(file, statements);
  const where = process.argv.includes("--local") ? "--local" : "--remote";
  // stdout off: wrangler echoes nothing personal, but the Action log is public; errors still reach stderr.
  execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--yes", "--file", file], { stdio: ["ignore", "ignore", "inherit"] });
}

/** (CI) radar-social.yml: our unanswered comments and the radar, into D1. Prints counts only (public log). */
async function radar(now: Date): Promise<number> {
  const cfg = RadarConfigSchema.parse(JSON.parse(readFileSync(join(ROOT, RADAR_CONFIG), "utf8")));
  const got = await collectRadar(client(), cfg, now);
  d1File(ingestSql(got, now));
  const bySource = (s: string) => got.radar.filter((r) => r.source === s).length;
  const lines = [
    `Radar ${now.toISOString().slice(0, 16)}Z`,
    `- comentários sem resposta: ${got.inbox.length} (em ${got.scannedMedia.length} posts nossos)`,
    `- radar: ${bySource("perfil")} fora da curva, ${bySource("hashtag")} de hashtags, ${bySource("marcacao")} marcações`,
    ...(got.problems.length ? ["", "Problemas:", ...got.problems.map((p) => `- ${p}`)] : []),
  ];
  const text = lines.join("\n");
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return 0;
}

/** (CI) insights-social.yml: the reels' numbers and the account's followers, into D1. Prints counts only (public log). */
async function insights(now: Date): Promise<number> {
  const run = await collectInsights(client(), readQueue(QUEUE_ROOT).map((e) => e.post), now);
  d1File(insightsSql(run));
  const withNumbers = run.reels.filter((r) => Object.keys(r.values).length).length;
  const lines = [
    `Insights ${run.takenAt.slice(0, 16)}Z`,
    `- seguidores: ${run.followers ?? "?"}; visitas ao perfil em ${run.totalsDay}: ${run.profileViews ?? "?"}; toques no link: ${run.linkTaps ?? "?"}`,
    `- reels lidos: ${withNumbers} de ${run.reels.length}`,
    ...(run.problems.length ? ["", "Problemas:", ...run.problems.map((p) => `- ${p}`)] : []),
  ];
  const text = lines.join("\n");
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  // Nothing read at all (no permission, token down): fail so the run shows red.
  return run.followers === null && !withNumbers ? 1 : 0;
}

/** "atende o radar": what still lacks a draft, for the Claude to write them (local only: personal text). */
function inbox(): number {
  const comments = d1<{ comment_id: string; media_permalink: string | null; media_caption: string | null; text: string; commented_at: string }>(
    "SELECT i.comment_id, i.media_permalink, i.media_caption, i.text, i.commented_at FROM ig_inbox i LEFT JOIN ig_drafts d ON d.kind = 'resposta' AND d.target_id = i.comment_id WHERE d.id IS NULL OR d.status = 'falhou' ORDER BY i.commented_at",
  );
  const posts = d1<{ media_id: string; source: string; owner: string | null; tag: string | null; permalink: string; caption: string | null; media_type: string | null; likes: number | null; comments: number | null; score: number | null; posted_at: string }>(
    "SELECT r.media_id, r.source, r.owner, r.tag, r.permalink, r.caption, r.media_type, r.likes, r.comments, r.score, r.posted_at FROM ig_radar r LEFT JOIN ig_drafts d ON d.kind = 'comentario' AND d.target_id = r.media_id WHERE d.id IS NULL ORDER BY r.posted_at DESC",
  );
  console.log(JSON.stringify({ respostas: comments, comentarios: posts }, null, 2));
  console.log(`\nPara responder: ${comments.length}. Para comentar: ${posts.length}. Rascunhos: npm run social -- drafts push <arquivo.json>`);
  return 0;
}

/** A published post of the queue, by its id (video-06-...), to its Instagram media id. */
function mediaOf(id: string): string {
  const { post } = findPost(id, QUEUE_ROOT);
  if (!post.mediaId) throw new Error(`${id}: sem mediaId (ainda não foi publicado?)`);
  return post.mediaId;
}

/** (CI) comentarios-social.yml: every comment of one post into D1. Prints the count only (public log). */
async function commentsFetch(id: string, now: Date): Promise<number> {
  const c = client();
  const mediaId = mediaOf(id);
  const rows = dumpRows(await c.allMediaComments(mediaId), await c.account());
  d1File(dumpSql(mediaId, rows, now));
  const text = `Comentários de ${id}: ${rows.length} gravados no D1 (só o texto, 48 h). Leia com: npm run social -- comments ${id}`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return 0;
}

/** Local: the comments fetched for a post, then deleted from D1 (personal text; --keep to read again). */
function commentsRead(id: string): number {
  const mediaId = mediaOf(id);
  const rows = d1<{ text: string; commented_at: string }>(`SELECT text, commented_at FROM ig_comment_dump WHERE media_id = ${sql(mediaId)} ORDER BY commented_at`);
  if (!rows.length) {
    console.log(`Nada no D1 para ${id}. Rode antes: gh workflow run comentarios-social.yml -f post=${id}`);
    return 0;
  }
  console.log(JSON.stringify(rows, null, 2));
  if (!process.argv.includes("--keep")) d1(`DELETE FROM ig_comment_dump WHERE media_id = ${sql(mediaId)}`);
  console.log(`\n${rows.length} comentários${process.argv.includes("--keep") ? " (mantidos no D1)" : " (apagados do D1)"}.`);
  return 0;
}

function pushDrafts(file: string, now: Date): number {
  const drafts = DraftsFileSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const known = new Set([
    ...d1<{ id: string }>("SELECT comment_id AS id FROM ig_inbox").map((r) => `resposta:${r.id}`),
    ...d1<{ id: string }>("SELECT media_id AS id FROM ig_radar").map((r) => `comentario:${r.id}`),
  ]);
  const unknown = drafts.filter((d) => !known.has(`${d.kind}:${d.target}`));
  if (unknown.length) throw new Error(`alvo fora do D1 (expirou ou id errado): ${unknown.map((d) => `${d.kind} ${d.target}`).join(", ")}`);
  if (!drafts.length) {
    console.log("Nenhum rascunho no arquivo.");
    return 0;
  }
  d1File(draftsSql(drafts, now));
  console.log(`${drafts.length} rascunho(s) no painel: /admin/comentarios`);
  return 0;
}

/** (CI) responder-social.yml: sends the reply the tech lead tapped "Enviar" on. Never twice. */
async function sendReply(id: number, now: Date): Promise<number> {
  const [d] = d1<{ kind: string; target_id: string; body: string; status: string }>(`SELECT kind, target_id, body, status FROM ig_drafts WHERE id = ${sql(id)}`);
  if (!d || d.kind !== "resposta") {
    console.log(`Rascunho ${id} não encontrado.`);
    return 1;
  }
  if (d.status === "enviado") {
    console.log(`Resposta ${id} já tinha saído.`);
    return 0;
  }
  if (d.status !== "enviando") {
    console.log(`Resposta ${id} não está marcada para envio (${d.status}).`);
    return 1;
  }
  const at = sql(now.toISOString());
  const sent = `UPDATE ig_drafts SET status = 'enviado', error = NULL, updated_at = ${at} WHERE id = ${sql(id)};\nDELETE FROM ig_inbox WHERE comment_id = ${sql(d.target_id)};\n`;
  const c = client();
  try {
    // A run that replied and died before writing D1 must not reply again on the retry.
    if (await c.repliedByUs(d.target_id)) {
      d1File(sent);
      console.log(`Resposta ${id}: o comentário já tinha resposta nossa.`);
      return 0;
    }
    await c.reply(d.target_id, d.body);
  } catch (e) {
    const msg = e instanceof GraphError ? `Instagram recusou (erro ${e.code ?? e.status}${e.subcode ? `/${e.subcode}` : ""})` : "falha ao enviar";
    d1File(`UPDATE ig_drafts SET status = 'falhou', error = ${sql(msg)}, updated_at = ${at} WHERE id = ${sql(id)};\n`);
    console.log(`Resposta ${id}: ${msg}`);
    return 1;
  }
  d1File(sent);
  console.log(`Resposta ${id} enviada.`);
  return 0;
}

async function publish(now: Date): Promise<number> {
  const due = readQueue(QUEUE_ROOT).filter((e) => isDue(e.post, now) || dueStories(e.post, now).length > 0 || dueTargets(e.post, now).length > 0);
  if (!due.length) {
    console.log("Nenhum post vencido.");
    return 0;
  }
  // Built on first use: a run with only the other networks does not need the Instagram token, nor the reverse.
  let ig: GraphClient | undefined;
  let failures = 0;
  const summary: string[] = [];
  for (const entry of due) {
    let post = entry.post;
    if (isDue(post, now)) {
      const outcome = await publishPost((ig ??= client()), post);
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
      const outcome = await publishStory((ig ??= client()), post.stories![i]!);
      post = applyStoryOutcome(post, i, outcome, now);
      writePost(entry.file, post);
      if (outcome.kind === "error") failures++;
      summary.push(`- **${post.id}** story ${i + 1}: ${outcome.kind === "error" ? `erro: ${outcome.message}` : `publicado ${outcome.mediaId}`}`);
    }
    for (const name of dueTargets(post, now)) {
      let outcome: TargetOutcome;
      try {
        outcome = await PUBLISHERS[name](post);
      } catch (e) {
        outcome = { kind: "error", message: e instanceof Error ? e.message : String(e) }; // missing secrets
      }
      post = applyTargetOutcome(post, name, outcome, now);
      writePost(entry.file, post);
      if (outcome.kind === "error") {
        failures++;
        summary.push(`- **${post.id}** ${TARGET_LABELS[name]}: erro: ${outcome.message}`);
      } else {
        const extra = outcome.kind === "already" ? " (já estava no ar)" : outcome.coverError ? ` (capa falhou: ${outcome.coverError})` : "";
        summary.push(`- **${post.id}** ${TARGET_LABELS[name]}: publicado ${outcome.permalink}${extra}`);
      }
    }
  }
  const text = summary.join("\n");
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
  return failures ? 1 : 0;
}

function retry(id: string, network: string): void {
  const name = TARGET_NAMES.find((n) => n === network);
  if (!name) throw new Error(`rede desconhecida: ${network} (use ${TARGET_NAMES.join(", ")})`);
  const entry = freshPost(id);
  writePost(entry.file, retryTarget(entry.post, name));
  console.log(`${id}: ${TARGET_LABELS[name]} sai na próxima rodada. Falta o commit e o push de ${entry.file}.`);
}

/** The cover comes from the repo: the release copy is deleted once the post is out. */
async function youtubeCover(id: string): Promise<void> {
  const entry = findPost(id, QUEUE_ROOT);
  const { mediaId, file } = youtubeCoverOf(entry.post);
  const path = join(entry.dir, file);
  if (!existsSync(path)) throw new Error(`${id}: a capa ${file} não está no repositório (falta o commit dela)`);
  await youtube().setThumbnail(mediaId, new Uint8Array(readFileSync(path)));
  console.log(`${id}: capa enviada para ${shortsUrl(mediaId)}`);
}

/** Each account on its own: a dead YouTube token must not hide the Instagram one, nor the reverse. */
async function health(): Promise<number> {
  let failures = 0;
  const checks: [string, () => Promise<void>][] = [
    ["Instagram", instagramHealth],
    // Off until npm run youtube:login writes the secrets.
    ...(process.env.YT_REFRESH_TOKEN ? [["YouTube", youtubeHealth] as [string, () => Promise<void>]] : []),
    ...(process.env.FB_ACCESS_TOKEN ? [["Facebook", facebookHealth] as [string, () => Promise<void>]] : []),
    ...(process.env.BUFFER_API_KEY ? [["TikTok", tiktokHealth] as [string, () => Promise<void>]] : []),
  ];
  for (const [name, run] of checks) {
    try {
      await run();
    } catch (e) {
      failures++;
      console.log(`${name}: ERRO: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return failures ? 1 : 0;
}

async function youtubeHealth(): Promise<void> {
  const channel = await youtube().channel();
  console.log(`YouTube ok: ${channel.title} (${channel.id})`);
}

/** Also lists the reels: that call is the guard against publishing twice, so it has to work before the first one. */
async function facebookHealth(): Promise<void> {
  const c = facebook();
  const { name } = await c.page();
  console.log(`Facebook ok: ${name}, ${(await c.recentReels()).length} reels recentes`);
}

async function tiktokHealth(): Promise<void> {
  const c = buffer();
  const { name } = await c.channel();
  console.log(`TikTok ok: ${name}, ${(await c.recentPosts()).length} posts recentes no Buffer`);
}

async function instagramHealth(): Promise<void> {
  const c = client();
  const acc = await c.account();
  const quota = await c.publishingQuota().catch(() => undefined);
  console.log(`Token ok: @${acc.username} (${acc.id})${quota ? `, ${quota.quotaUsage}/${quota.quotaTotal ?? "?"} posts nas últimas 24 h` : ""}`);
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
      return check(findPost(arg, QUEUE_ROOT), { fit: false }).ok ? 0 : 1;
    }
    case "cupom": {
      if (!arg) throw new Error("uso: social cupom <id>");
      const { post } = findPost(arg, QUEUE_ROOT);
      const named = sightsIn(post, validTickets(ticketDay(new Date(post.publishAt)))).flatMap((s) => couponTexts(s) ?? []);
      if (named.length === 0) console.log("Nenhuma atração citada tem cupom conferido e válido na data do post.");
      for (const t of named) console.log(`Legenda:\n${t.caption}\n\n1º comentário (depois da linha da /ig):\n${t.comment}\n`);
      return 0;
    }
    case "stage":
      if (!arg) throw new Error("uso: social stage <id>");
      await stage(arg);
      return 0;
    case "approve": {
      if (!arg) throw new Error("uso: social approve <id> [--revision N] [--at AAAA-MM-DDTHH:MM:00-03:00]");
      const rev = flag("--revision") === undefined ? undefined : Number(flag("--revision"));
      if (rev !== undefined && !(Number.isInteger(rev) && rev >= 1)) throw new Error("--revision precisa ser um inteiro ≥ 1");
      const at = flag("--at");
      if (at !== undefined && (!SCHEDULE_AT.test(at) || Number.isNaN(Date.parse(at)))) throw new Error("--at precisa ser AAAA-MM-DDTHH:MM:00-03:00");
      await approve(arg, now, rev, at);
      return 0;
    }
    case "reschedule": {
      const at = flag("--at");
      if (!arg || !at) throw new Error("uso: social reschedule <id> --at AAAA-MM-DDTHH:MM:00-03:00 [--revision N]");
      if (!SCHEDULE_AT.test(at) || Number.isNaN(Date.parse(at))) throw new Error("--at precisa ser AAAA-MM-DDTHH:MM:00-03:00");
      const rev = flag("--revision") === undefined ? undefined : Number(flag("--revision"));
      if (rev !== undefined && !(Number.isInteger(rev) && rev >= 1)) throw new Error("--revision precisa ser um inteiro ≥ 1");
      reschedule(arg, at, rev);
      return 0;
    }
    case "unapprove": {
      if (!arg) throw new Error("uso: social unapprove <id> [--revision N]");
      const rev = flag("--revision") === undefined ? undefined : Number(flag("--revision"));
      if (rev !== undefined && !(Number.isInteger(rev) && rev >= 1)) throw new Error("--revision precisa ser um inteiro ≥ 1");
      unapprove(arg, rev);
      return 0;
    }
    case "delete": {
      if (!arg) throw new Error("uso: social delete <id> [--revision N]");
      const rev = flag("--revision") === undefined ? undefined : Number(flag("--revision"));
      if (rev !== undefined && !(Number.isInteger(rev) && rev >= 1)) throw new Error("--revision precisa ser um inteiro ≥ 1");
      remove(arg, rev);
      return 0;
    }
    case "roteiro-ok": {
      if (!arg) throw new Error("uso: social roteiro-ok <id> [--revision N]");
      const rev = flag("--revision") === undefined ? undefined : Number(flag("--revision"));
      if (rev !== undefined && !(Number.isInteger(rev) && rev >= 1)) throw new Error("--revision precisa ser um inteiro ≥ 1");
      approveScript(arg, now, rev);
      return 0;
    }
    case "final":
      if (!arg) throw new Error("uso: social final <id> [--nota \"o que mudou\"]");
      await finalize(arg, now);
      return 0;
    case "cleanup":
      return cleanup(now);
    case "revisar":
      if (!arg) throw new Error("uso: social revisar <id> --local [--nota \"o que mudou\"]");
      revise(arg);
      return 0;
    case "pedidos":
      return requests();
    case "publish":
      return publish(now);
    case "retry": {
      const network = process.argv[4];
      if (!arg || !network) throw new Error("uso: social retry <id> youtube|facebook|tiktok");
      retry(arg, network);
      return 0;
    }
    case "youtube-cover":
      if (!arg) throw new Error("uso: social youtube-cover <id>");
      await youtubeCover(arg);
      return 0;
    case "health":
      return health();
    case "radar":
      return radar(now);
    case "insights":
      return insights(now);
    case "inbox":
      return inbox();
    case "comments-fetch":
      if (!arg) throw new Error("uso: social comments-fetch <id do post>");
      return commentsFetch(arg, now);
    case "comments":
      if (!arg) throw new Error("uso: social comments <id do post> [--keep] [--local]");
      return commentsRead(arg);
    case "drafts": {
      const file = process.argv[4];
      if (arg !== "push" || !file) throw new Error("uso: social drafts push <arquivo.json> [--local]");
      return pushDrafts(file, now);
    }
    case "reply": {
      const id = Number(arg);
      if (!Number.isInteger(id) || id < 1) throw new Error("uso: social reply <id do rascunho>");
      return sendReply(id, now);
    }
    default:
      throw new Error("uso: social list | check <id> | stage <id> [--nota ...] | approve <id> [--revision N] | roteiro-ok <id> [--revision N] | final <id> | reschedule <id> --at ISO | unapprove <id> | pedidos | revisar <id> --local | publish | retry <id> youtube|facebook|tiktok | youtube-cover <id> | cleanup | health | radar | inbox | drafts push <arquivo> | reply <id> | comments-fetch <id> | comments <id> [--keep]");
  }
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
