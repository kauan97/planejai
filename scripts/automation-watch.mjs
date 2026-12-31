/**
 * Local watcher for the Claude automation session (docs/automacoes.md). Checks by itself, with no model tokens,
 * and EXITS only when there is work that needs the Claude: run in the background, its exit wakes the session.
 *
 *   node scripts/automation-watch.mjs          → waits (9h to 22h) and exits with the work on stdout
 *   node scripts/automation-watch.mjs --once   → one dry pass: says what it sees, dispatches and records nothing
 *
 * Weekly usage at USAGE_LIMIT or more (or unreadable): never wakes the Claude; the work stays for later. The steps
 * that cost no tokens (publishing approved posts, refreshing the radar) go on.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const DIR = join(ROOT, ".cache/automacao");
const STATE = join(DIR, "state.json");
const LOCK = join(DIR, "watch.pid");
const ORIGIN = join(DIR, "origin");
const USAGE_LIMIT = 95;
const OPEN_HOUR = 9;
const CLOSE_HOUR = 22;
/** Since 31/12/2026 the radar only brings replies on our posts: once here, plus the workflow's own ~7h run. */
const RADAR_HOURS = [14];
const TICK_MS = 5 * 60_000;
/** Post requests from /admin and radar items: read with the "Pedidos ao Claude", every 10 min (tech lead, 26/12/2026). */
const POLL_MS = 10 * 60_000;
/** "Pedidos ao Claude" (/admin/pedidos): read every 10 min; each read is also the heartbeat the panel shows. */
const TASKS_MS = 10 * 60_000;
/** Automatic reels (docs/desenho-reels-automaticos.md): produced at 9h for the next day, one per slot. */
/**
 * Reel slots in Brasília time, as decimal hours. One rich reel a day at 11h45 since 30/12/2026 (tech lead): 17h45 is left
 * for an excellent carousel made by hand, so the 9h run never asks for a second reel (31/12/2026).
 */
export const REEL_HOURS = [11.75];
/** A post fills a slot only within this many hours of it (an 18h carousel does not fill 11h45). */
const SLOT_REACH_H = 3;
const PAUTA_MINUTES = 9 * 60;
/** Reel themes (/admin/temas): always 12 suggestions waiting for his approval; at 8 or fewer, suggest the rest (tech lead, 26/12/2026). */
export const THEMES_TARGET = 12;
export const THEMES_LOW = 8;
/** A refill that did not land (push failed, he is away) is asked for again only after this. */
const THEMES_RETRY_MS = 6 * 60 * 60_000;
/** A post touched this recently is being worked on in another session. */
const BUSY_MS = 3 * 60 * 60_000;
/** An approved script is not edited again until the final render (tech lead, 25/12/2026): a short hold is enough. */
const FINAL_BUSY_MS = 30 * 60_000;

// ---------- pure rules (src/social/automation-watch.test.ts) ----------

/** "Current week (all models): 87% used" → 87; null when the text has no such line. */
export function weeklyUsage(text) {
  const m = /Current week \(all models\):\s*(\d+(?:\.\d+)?)% used/.exec(text);
  return m ? Number(m[1]) : null;
}

export const mayWake = (usage) => usage !== null && usage < USAGE_LIMIT;
/** `until` (ms): a one-off extension past CLOSE_HOUR, e.g. AUTOMATION_OPEN_UNTIL=2026-12-26T02:00:00-03:00 (tech lead, 25/12/2026). */
export const isOpen = (now, until = Number.NaN) =>
  (now.getHours() >= OPEN_HOUR && now.getHours() < CLOSE_HOUR) || now.getTime() < until;

/** The latest radar slot already reached today, as "YYYY-MM-DD 14"; null before the first one. */
export function radarSlot(now) {
  const hour = RADAR_HOURS.filter((h) => h <= now.getHours()).at(-1);
  return hour === undefined ? null : `${localDay(now)} ${hour}`;
}

export function localDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The day after, as "YYYY-MM-DD" (local time). */
export function nextDay(d) {
  return localDay(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12));
}

/**
 * Reel slots of `day` ("YYYY-MM-DD") with no post yet: a post that is not in erro fills the slot whose hour is the
 * nearest to its publishAt (Brasília time), so a reel moved to 12h30 by hand still counts.
 */
export function missingSlots(posts, day) {
  const taken = new Set();
  for (const p of posts) {
    if (!p || p.status === "erro" || typeof p.publishAt !== "string") continue;
    const brt = new Date(Date.parse(p.publishAt) - 3 * 3_600_000);
    if (brt.toISOString().slice(0, 10) !== day) continue;
    const hour = brt.getUTCHours() + brt.getUTCMinutes() / 60;
    const near = REEL_HOURS.reduce((a, b) => (Math.abs(b - hour) < Math.abs(a - hour) ? b : a));
    if (Math.abs(near - hour) <= SLOT_REACH_H) taken.add(near);
  }
  const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  return REEL_HOURS.filter((h) => !taken.has(h)).map((h) => `${day}T${hhmm(h)}:00-03:00`);
}

/** Automatic reels whose script he approved in /admin: the Claude renders the Gemini voice (`social final`). */
export function finalsDue(posts) {
  return posts.filter((p) => p?.phase === "roteiro-ok" && p.status === "pendente").map((p) => ({ id: p.id, key: `final:${p.id}:${p.revision}` }));
}

/** Output of `social -- pedidos` → one item per request. */
export function parseRequests(text) {
  return text
    .split(/\n(?=\S+ \(revisão \d+\))/)
    .map((block) => ({ post: /^(\S+) \(revisão \d+\)/.exec(block.trim())?.[1], text: block.trim() }))
    .filter((r) => r.post);
}

/** New panel requests → lines that wake the Claude; a recently touched post gets a "check first" note, never a hold. */
export function requestLines(fresh, busy) {
  if (!fresh.length) return [];
  return ["## PAINEL: pedidos novos", ...fresh.map((r) => (busy(r.post) ? `${r.text}\n  (post mexido nas últimas 3 h: confira se outra sessão já está nele antes de começar)` : r.text))];
}

/** Output of `social -- inbox` (JSON and a summary line) → ids still without a draft. */
/**
 * How long to sleep: the usual tick, but when an approved post falls due before it ends, wake just after its time
 * (30 s of margin, the workflow checks the time again), so it goes out about 2 min late instead of up to 7.
 */
export function nextWait(publishTimes, now, tick = TICK_MS) {
  const soon = publishTimes.map((t) => Date.parse(t) + 30_000).filter((t) => t > now && t < now + tick);
  return soon.length ? Math.max(10_000, Math.min(...soon) - now) : tick;
}

/** Output of `pedidos-claude -- fila` → one wake key per request version (a reply from him re-queues it). */
export function parseTasks(text) {
  const data = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
  return data.pedidos.map((p) => ({ key: `pedido:${p.id}:${p.updated_at}`, id: p.id, deploy: p.deploy, text: (p.messages.at(-1)?.body ?? p.body).replace(/\s+/g, " ").slice(0, 300) }));
}

export function parseInbox(text) {
  const data = JSON.parse(text.slice(0, text.lastIndexOf("}") + 1));
  // Only replies on our posts wake the Claude: comment drafts on other accounts' posts ended on 31/12/2026 (tech lead).
  return data.respostas.map((r) => `resposta:${r.comment_id}`);
}

// ---------- effects ----------

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", timeout: 10 * 60_000, maxBuffer: 32 << 20, stdio: ["ignore", "pipe", "pipe"], ...opts });
const social = (...args) => run("npm", ["run", "-s", "social", "--", ...args]);
const log = (msg) => console.error(`${new Date().toLocaleString("pt-BR")} ${msg}`);

function attempt(label, fn) {
  try {
    return fn();
  } catch (e) {
    log(`${label}: ${String(e.stderr || e.message).trim().split("\n").at(-1)}`);
    return undefined;
  }
}

function notify(text) {
  attempt("notify", () => run("notify-send", ["Roteiro SC: automações", text]));
}

function claudeBinary() {
  const base = join(homedir(), ".vscode/extensions");
  const found = (existsSync(base) ? readdirSync(base) : [])
    .filter((d) => d.startsWith("anthropic.claude-code-"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }))
    .map((d) => join(base, d, "resources/native-binary/claude"))
    .filter((f) => existsSync(f));
  return found.at(-1) ?? "claude";
}

/** `/usage` is a local command: it answers without calling the model. */
const readUsage = () => attempt("uso", () => weeklyUsage(run(claudeBinary(), ["-p", "/usage"], { cwd: DIR, timeout: 90_000 }))) ?? null;

/** What is on GitHub, not the local copy (another session may be editing it). */
function syncOrigin() {
  run("git", ["fetch", "-q", "origin", "main"]);
  const tar = execFileSync("git", ["archive", "origin/main", "--", ":(glob)docs/marketing/posts/*/*/post.json", ":(glob)content/**/*.json", "src/app/seo-published.json"], { maxBuffer: 64 << 20 });
  rmSync(ORIGIN, { recursive: true, force: true });
  mkdirSync(ORIGIN, { recursive: true });
  execFileSync("tar", ["-x", "-C", ORIGIN], { input: tar });
}

const originScript = (name) => run("node", [join(ROOT, "scripts", name)], { cwd: ORIGIN }).trim();

function postBusy(id, now, busyMs = BUSY_MS) {
  const root = join(ROOT, "docs/marketing/posts");
  // the video script lives outside the post folder (.cache/video/anim/<id>.mjs)
  const script = join(ROOT, ".cache/video/anim", `${id}.mjs`);
  if (existsSync(script) && now - statSync(script).mtimeMs < busyMs) return true;
  return readdirSync(root, { withFileTypes: true }).some((kind) => {
    const dir = join(root, kind.name, id);
    return kind.isDirectory() && existsSync(dir) && readdirSync(dir).some((f) => now - statSync(join(dir, f)).mtimeMs < busyMs);
  });
}

/** Every post.json on GitHub, read from the copy the last pass synced. */
function originPosts() {
  const root = join(ORIGIN, "docs/marketing/posts");
  if (!existsSync(root)) return [];
  return readdirSync(root, { recursive: true })
    .filter((f) => String(f).endsWith("post.json"))
    .map((f) => attempt("post.json", () => JSON.parse(readFileSync(join(root, String(f)), "utf8"))))
    .filter(Boolean);
}

/** publishAt of the approved posts on GitHub. */
function approvedTimes() {
  return originPosts()
    .filter((p) => p.status === "aprovado" && typeof p.publishAt === "string")
    .map((p) => p.publishAt);
}

/** 9h: the reels of tomorrow still missing (none: nothing to do today). */
function pautaWork(now) {
  const tomorrow = nextDay(new Date(now));
  const slots = missingSlots(originPosts(), tomorrow);
  if (!slots.length) return [];
  return [`## PAUTAS: reels de ${tomorrow} (docs/desenho-reels-automaticos.md)`, `Horários vagos: ${slots.join(", ")}`];
}

/** How many themes to suggest now: approved ones do not count, only those waiting for him; 0 above the floor. */
export function themesToSuggest(stock, target = THEMES_TARGET, low = THEMES_LOW) {
  const have = stock?.sugeridos ?? 0;
  return have > low ? 0 : target - have;
}

function themesWork(state, now) {
  if (now - (state.themesAt ?? 0) < THEMES_RETRY_MS) return [];
  const stock = attempt("temas", () => JSON.parse(run("npm", ["run", "-s", "temas", "--", "estoque"])));
  if (!stock) return [];
  const n = themesToSuggest(stock);
  if (!n) return [];
  return [
    `## TEMAS: ${stock.sugeridos} temas esperando a aprovação do tech lead (${stock.aprovados} já aprovados); sugira ${n} para voltar a ${THEMES_TARGET} (docs/automacoes.md)`,
  ];
}

/** Scripts he approved, not shown to the Claude yet (another session working on the post waits). */
function finalWork(state, now) {
  const seen = new Set(state.seen ?? []);
  return finalsDue(originPosts()).filter((f) => !seen.has(f.key) && !postBusy(f.id, now, FINAL_BUSY_MS));
}

/** Approved and due posts: GitHub's own schedule runs hours late. The workflow decides again what is really due. */
function publishDue(state, now, dry) {
  // Off since 31/12/2026: the Cloudflare Worker roteirosc-cron fires publicar-social.yml every 15 min (desenho-agendador-cloudflare.md).
  if (process.env.WATCH_PUBLISH !== "1") return;
  attempt("origin", syncOrigin);
  const due = attempt("fila", () => originScript("social-due.mjs"));
  if (!due) return;
  if (now - (state.publishAt ?? 0) < 30 * 60_000) return;
  if (dry) return log(`publicaria: ${due.replaceAll("\n", ", ")}`);
  if (attempt("publicar", () => run("gh", ["workflow", "run", "publicar-social.yml"])) === undefined) return;
  state.publishAt = now;
  log(`publicação disparada: ${due.replaceAll("\n", ", ")}`);
}

function refreshRadar(state, now, dry) {
  const slot = radarSlot(new Date(now));
  if (!slot || state.radarSlot === slot) return;
  if (dry) return log(`dispararia o radar (${slot}h)`);
  if (attempt("radar", () => run("gh", ["workflow", "run", "radar-social.yml"])) === undefined) return;
  state.radarSlot = slot;
  state.pollAt = now - POLL_MS + 10 * 60_000; // the inbox is read once the workflow had time to finish
  log(`radar disparado (${slot}h)`);
}

/** Requests and comments not shown to the Claude yet. `seen` is replaced only when he is really woken. */
function pollWork(state, now) {
  const requests = attempt("pedidos", () => parseRequests(social("pedidos"))) ?? [];
  const inbox = attempt("inbox", () => parseInbox(social("inbox"))) ?? [];
  const seen = new Set(state.seen ?? []);
  // A post touched recently is not proof that someone took the request (26/12/2026: the bee reel waited 1h30 in
  // silence), so every new request wakes the Claude once; the note tells him to check before working on it.
  const fresh = requests.filter((r) => !seen.has(r.text));
  const freshInbox = inbox.filter((id) => !seen.has(id));
  const lines = [
    ...requestLines(fresh, (post) => postBusy(post, now)),
    ...(freshInbox.length ? [`## RADAR: ${freshInbox.length} itens novos sem rascunho (npm run social -- inbox)`] : []),
  ];
  return { lines, seen: [...seen, ...fresh.map((r) => r.text), ...freshInbox].slice(-500) };
}

/** Once a day after 9h30: the numbers go to a file, the Claude gets the short version. */
function dailyRound(now) {
  const day = localDay(new Date(now));
  const file = join(DIR, `ronda-${day}.txt`);
  const since = new Date(now - 24 * 3_600_000).toISOString();
  const failed = attempt("actions", () => run("gh", ["run", "list", "--status", "failure", "--created", `>=${since}`, "--limit", "20", "--json", "name,url", "--jq", '.[] | "\\(.name) \\(.url)"']).trim());
  const issues = attempt("issues", () => run("gh", ["issue", "list", "--state", "open", "--limit", "10", "--json", "number,title", "--jq", '.[] | "#\\(.number) \\(.title)"']).trim());
  const guides = attempt("guias", () => originScript("guides-due.mjs"));
  const queue = attempt("fila", () =>
    readdirSync(join(ORIGIN, "docs/marketing/posts"), { recursive: true })
      .filter((f) => String(f).endsWith("post.json"))
      .map((f) => JSON.parse(readFileSync(join(ORIGIN, "docs/marketing/posts", String(f)), "utf8")))
      .filter((p) => p.status !== "publicado")
      .map((p) => `${p.status} ${p.publishAt} ${p.id}`)
      .join("\n"),
  );
  const metrics = attempt("metrics", () => run("npm", ["run", "-s", "metrics"]));
  writeFileSync(file, metrics ?? "metrics falhou\n");
  const show = (v) => (v === undefined ? "não consegui ler" : v || "nada");
  return [
    `## RONDA de ${day}`,
    `Falhas no Actions (24 h): ${show(failed)}`,
    `Issues abertas: ${show(issues)}`,
    `Guias vencidos fora do ar: ${show(guides)}`,
    `Fila do Instagram: ${show(queue)}`,
    `Métricas e reportes: ${file}`,
  ];
}

/** Requests from /admin/pedidos not shown to the Claude yet. Reading the queue leaves the heartbeat. */
function pollTasks(state, paused) {
  const tasks = attempt("pedidos ao Claude", () => parseTasks(run("npm", ["run", "-s", "pedidos-claude", "--", "fila", ...(paused ? ["--pausado"] : [])]))) ?? [];
  const seen = new Set(state.seen ?? []);
  return tasks.filter((t) => !seen.has(t.key));
}

/** Approved businesses still out of the app (docs/desenho-cadastro-negocios.md, "Cadastro automático"), once per approval. */
function pollBusiness(state) {
  const items = attempt("negócios aprovados", () => JSON.parse(run("npm", ["run", "-s", "negocios", "--", "fila"]))) ?? [];
  const seen = new Set(state.seen ?? []);
  return items.filter((b) => !seen.has(b.key));
}

function weeklySeo(now) {
  const file = join(DIR, `gsc-${localDay(new Date(now))}.txt`);
  const out = attempt("gsc", () => run("npm", ["run", "-s", "gsc"]));
  writeFileSync(file, out ?? "gsc falhou\n");
  return [`## SEO semanal: ${out === undefined ? "o npm run gsc falhou" : file}`];
}

function pass(state, now, dry) {
  const date = new Date(now);
  const day = localDay(date);
  const minutes = date.getHours() * 60 + date.getMinutes();
  publishDue(state, now, dry);
  refreshRadar(state, now, dry);

  const poll = dry || now - (state.pollAt ?? 0) >= POLL_MS;
  const round = minutes >= 9 * 60 + 30 && state.roundDay !== day;
  const seo = date.getDay() === 1 && date.getHours() >= 10 && state.seoDay !== day;
  const taskPoll = dry || now - (state.tasksAt ?? 0) >= TASKS_MS;
  const tasks = taskPoll ? pollTasks(state, false) : [];
  const businesses = taskPoll ? pollBusiness(state) : [];
  if (taskPoll && !dry) state.tasksAt = now;
  const finals = finalWork(state, now);
  const themes = taskPoll ? themesWork(state, now) : [];
  const pautaDue = minutes >= PAUTA_MINUTES && state.pautaDay !== day;
  const pautas = pautaDue ? pautaWork(now) : [];
  if (pautaDue && !pautas.length && !dry) state.pautaDay = day; // tomorrow is already full
  if (!poll && !round && !seo && !tasks.length && !businesses.length && !finals.length && !pautas.length && !themes.length) return null;

  const usage = readUsage();
  if (!mayWake(usage)) {
    const reason = usage === null ? "não consegui ler o uso semanal" : `uso semanal em ${usage}%`;
    log(`pausado: ${reason}`);
    // the panel says "pausado pelo uso semanal" instead of "lido em até 10 min"
    if (!dry) attempt("pedidos ao Claude", () => run("npm", ["run", "-s", "pedidos-claude", "--", "fila", "--pausado"]));
    if (!dry && state.pausedDay !== day) notify(`Pausadas: ${reason}. Posts aprovados continuam saindo.`);
    if (!dry) Object.assign(state, { pausedDay: day, pollAt: now });
    return null;
  }
  const work = poll ? pollWork(state, now) : { lines: [], seen: state.seen ?? [] };
  const taskLines = tasks.length
    ? [`## PEDIDOS AO CLAUDE: ${tasks.length} (npm run -s pedidos-claude -- ver <id>)`, ...tasks.map((t) => `#${t.id}${t.deploy ? " [pode publicar]" : ""}: ${t.text}`)]
    : [];
  const businessLines = businesses.length
    ? [`## NEGÓCIOS APROVADOS: ${businesses.length} (rotina "Cadastro automático" do docs/desenho-cadastro-negocios.md)`, ...businesses.map((b) => `#${b.id} ${b.nome} (${b.tipo}, ${b.destino})${b.test ? " [teste: só npm run -s negocios -- teste " + b.id + "]" : ""}`)]
    : [];
  const finalLines = finals.length ? [`## VERSÃO FINAL: roteiro aprovado no /admin (voz Gemini e social final)`, ...finals.map((f) => f.id)] : [];
  const lines = [...taskLines, ...businessLines, ...finalLines, ...pautas, ...themes, ...work.lines, ...(round && !dry ? dailyRound(now) : []), ...(seo && !dry ? weeklySeo(now) : [])];
  if (dry) return [`Uso semanal: ${usage}%`, ...lines, ...(round ? ["(faria a ronda)"] : []), ...(seo ? ["(faria o SEO)"] : [])];
  if (poll) state.pollAt = now;
  state.seen = [...work.seen, ...tasks.map((t) => t.key), ...businesses.map((b) => b.key), ...finals.map((f) => f.key)].slice(-500);
  if (pautas.length) state.pautaDay = day;
  if (themes.length) state.themesAt = now;
  if (round) state.roundDay = day;
  if (seo) state.seoDay = day;
  return lines.length ? [`Uso semanal: ${usage}%`, ...lines] : null;
}

function alreadyRunning() {
  if (!existsSync(LOCK)) return false;
  try {
    return readFileSync(`/proc/${Number(readFileSync(LOCK, "utf8"))}/cmdline`, "utf8").includes("automation-watch");
  } catch {
    return false;
  }
}

async function main() {
  mkdirSync(DIR, { recursive: true });
  const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};
  if (process.argv.includes("--once")) {
    console.log((pass(state, Date.now(), true) ?? ["Nada a fazer."]).join("\n"));
    return;
  }
  if (alreadyRunning()) {
    console.log("JÁ RODANDO: há outro vigia ativo; não rearme.");
    return;
  }
  writeFileSync(LOCK, String(process.pid));
  for (;;) {
    const now = Date.now();
    if (isOpen(new Date(now), Date.parse(process.env.AUTOMATION_OPEN_UNTIL ?? ""))) {
      const lines = pass(state, now, false);
      writeFileSync(STATE, JSON.stringify(state, null, 2));
      if (lines) {
        rmSync(LOCK, { force: true });
        console.log(lines.join("\n"));
        return;
      }
    }
    await new Promise((r) => setTimeout(r, nextWait(approvedTimes(), Date.now())));
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
