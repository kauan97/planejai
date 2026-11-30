/**
 * Travel-critic review of the AI drafts: one verdict per draft (approve, fix with a patch, reject).
 *   npm run -s data:review:check -- .cache/review/<dest>/<kind>.json
 *   npm run data:review:apply -- --dest=<id>
 * Verdict files that fail the check are reported and skipped; nothing partial is written.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import { DESTINATIONS, isDestinationId, type Destination } from "../destinations";
import { DraftVerdict, DRAFTS_DIR, PlaceDraft } from "../schemas";

export const REVIEW_DIR = ".cache/review";

/** The draft after the verdict. Reject = kept out of itineraries, with the critic's reason. */
export function applyVerdict(draft: PlaceDraft, verdict: DraftVerdict, today: string): PlaceDraft {
  const ai_review = { by: "travel-critic" as const, verdict: verdict.verdict, reason: verdict.reason, at: today };
  if (verdict.verdict === "reject") return { ...draft, skip: draft.skip ?? { reason: verdict.reason.slice(0, 160) }, ai_review };
  if (verdict.verdict === "fix") return PlaceDraft.parse({ ...draft, ...verdict.patch, ai_review });
  return { ...draft, ai_review };
}

/** Problems of a verdict list against the drafts it reviews (empty = valid). */
export function reviewIssues(drafts: PlaceDraft[], raw: unknown): string[] {
  const parsed = DraftVerdict.array().safeParse(raw);
  if (!parsed.success) return parsed.error.issues.slice(0, 20).map((i) => `${i.path.join(".")}: ${i.message}`);
  const issues: string[] = [];
  const byId = new Map(drafts.map((d) => [d.id, d]));
  const seen = new Set<string>();
  for (const v of parsed.data) {
    if (seen.has(v.id)) issues.push(`${v.id}: veredito repetido`);
    seen.add(v.id);
    const draft = byId.get(v.id);
    if (!draft) {
      issues.push(`${v.id}: não existe nos rascunhos`);
      continue;
    }
    if (v.verdict === "fix") {
      const result = PlaceDraft.safeParse({ ...draft, ...v.patch });
      if (!result.success) issues.push(...result.error.issues.slice(0, 3).map((i) => `${v.id}: patch inválido em ${i.path.join(".")}: ${i.message}`));
      else if (result.data.duration_minutes.typical < result.data.duration_minutes.min) issues.push(`${v.id}: duração típica menor que a mínima`);
    }
  }
  for (const d of drafts) if (!seen.has(d.id)) issues.push(`${d.id}: sem veredito`);
  return issues;
}

const draftsPath = (destination: Destination, kind: string) => join(destination.dataDir, DRAFTS_DIR, `${kind}.json`);
const readDrafts = (path: string) => PlaceDraft.array().parse(JSON.parse(readFileSync(path, "utf8")));

/** `.cache/review/<dest>/<kind>.json` → issues against `data/<dir>/drafts/<kind>.json`. */
export function checkReviewFile(path: string): string[] {
  const dest = basename(join(path, ".."));
  if (!isDestinationId(dest)) return [`destino desconhecido na pasta: ${dest}`];
  const drafts = draftsPath(DESTINATIONS[dest], basename(path, ".json"));
  if (!existsSync(drafts)) return [`não há rascunhos em ${drafts}`];
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return [`JSON inválido: ${String(e)}`];
  }
  return reviewIssues(readDrafts(drafts), raw);
}

function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (command === "check") {
    const path = rest[0];
    if (!path) throw new Error("uso: data:review:check -- <arquivo de vereditos>");
    const issues = checkReviewFile(path);
    if (issues.length) {
      for (const i of issues.slice(0, 40)) console.error(`✗ ${i}`);
      process.exit(1);
    }
    console.log(`OK: ${path}`);
    return;
  }
  if (command !== "apply") throw new Error("uso: review.ts check <arquivo> | apply --dest=<id>");
  const { values } = parseArgs({ args: rest, options: { dest: { type: "string", default: "florianopolis" } } });
  if (!isDestinationId(values.dest)) throw new Error(`destino desconhecido: ${values.dest}`);
  const destination = DESTINATIONS[values.dest];
  const dir = join(REVIEW_DIR, destination.id);
  const today = new Date().toISOString().slice(0, 10);
  const counts = { approve: 0, fix: 0, reject: 0 };
  for (const file of existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : []) {
    const path = join(dir, file);
    const issues = checkReviewFile(path);
    if (issues.length) {
      console.error(`✗ ${file}: ${issues.slice(0, 3).join("; ")}`);
      continue;
    }
    const target = draftsPath(destination, basename(file, ".json"));
    const verdicts = new Map(DraftVerdict.array().parse(JSON.parse(readFileSync(path, "utf8"))).map((v) => [v.id, v]));
    const updated = readDrafts(target).map((d) => {
      const v = verdicts.get(d.id)!;
      counts[v.verdict] += 1;
      return applyVerdict(d, v, today);
    });
    writeFileSync(target, `${JSON.stringify(updated, null, 2)}\n`);
  }
  console.log(`${destination.name}: ${counts.approve} aprovados, ${counts.fix} corrigidos, ${counts.reject} reprovados`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
