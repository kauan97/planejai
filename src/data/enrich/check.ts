/**
 * Validates one enrichment output file against PlaceDraft and its input batch.
 *   npm run -s data:enrich:check -- .cache/enrich/<dest>/out/batch-001.json
 */
import { readFileSync } from "node:fs";
import { PlaceDraft } from "../schemas";

export function checkBatch(outPath: string): string[] {
  const inPath = outPath.replace("/out/", "/in/");
  const input = JSON.parse(readFileSync(inPath, "utf8")) as { items: { id: string; kind: string; sources: unknown[] }[] };
  const issues: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(outPath, "utf8"));
  } catch (e) {
    return [`JSON inválido: ${String(e)}`];
  }
  const result = PlaceDraft.array().safeParse(parsed);
  if (!result.success) return result.error.issues.slice(0, 20).map((i) => `${i.path.join(".")}: ${i.message}`);
  const byId = new Map(result.data.map((d) => [d.id, d]));
  for (const item of input.items) {
    const d = byId.get(item.id);
    if (!d) issues.push(`${item.id}: faltando`);
    else if (d.kind !== item.kind) issues.push(`${item.id}: kind '${d.kind}' diferente de '${item.kind}'`);
    else if (JSON.stringify(d.sources) !== JSON.stringify(item.sources)) issues.push(`${item.id}: sources devem ser copiadas do candidato`);
    if (d && d.duration_minutes.typical < d.duration_minutes.min) issues.push(`${item.id}: duração típica menor que a mínima`);
  }
  for (const id of byId.keys()) if (!input.items.some((i) => i.id === id)) issues.push(`${id}: não está no lote`);
  return issues;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const path = process.argv[2];
  if (!path) throw new Error("uso: data:enrich:check -- <arquivo de saída>");
  const issues = checkBatch(path);
  if (issues.length) {
    for (const i of issues) console.error(`✗ ${i}`);
    process.exit(1);
  }
  console.log(`OK: ${path}`);
}
