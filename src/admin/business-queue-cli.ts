/**
 * The Claude's side of the automatic business entry (docs/desenho-cadastro-negocios.md, "Cadastro automático"), on the
 * remote D1 through wrangler:
 *
 *   npm run -s negocios -- fila                  approved without an itinerary link (JSON: id, nome, key, test)
 *   npm run -s negocios -- pronto <id> <url>     saves the link (live and checked) and rings "já está no app"
 *   npm run -s negocios -- preciso <id> <motivo> rings "preciso de você", the business stays in the queue
 *   npm run -s negocios -- teste <id>            a test approval: rings once, never enters the app
 */
import { execFileSync } from "node:child_process";
import { BUSINESS_QUEUE_SQL, needSql, queueItems, testSql, readySql, siteLink, type QueueRow } from "./business-queue";

const where = process.argv.includes("--local") ? "--local" : "--remote";

function d1<T>(command: string): T[] {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--json", "--command", command], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 << 20 });
  return (JSON.parse(out) as { results: T[] }[]).at(-1)?.results ?? [];
}

function row(id: number): QueueRow {
  const [r] = d1<QueueRow>(`SELECT id, nome, tipo, destino, decided_at FROM business_submissions WHERE id = ${id} AND status = 'aprovado'`);
  if (!r) throw new Error(`o envio ${id} não está aprovado`);
  return r;
}

function main(): number {
  const [cmd, idArg, ...rest] = process.argv.slice(2).filter((a) => a !== "--local");
  const id = Number(idArg);
  const now = new Date();
  if (cmd === "fila") {
    console.log(JSON.stringify(queueItems(d1<QueueRow>(BUSINESS_QUEUE_SQL))));
    return 0;
  }
  if (!Number.isInteger(id) || id < 1) {
    console.error("uso: fila | pronto <id> <url> | preciso <id> <motivo> | teste <id>");
    return 1;
  }
  const r = row(id);
  if (cmd === "pronto") {
    const link = siteLink(rest[0] ?? "");
    if (!link) {
      console.error("o link precisa ser https://roteirosc.com.br/roteiro?...");
      return 1;
    }
    d1(readySql(id, r.nome, link, now));
    console.log(`#${id} ${r.nome}: link gravado e aviso no sininho`);
    return 0;
  }
  if (cmd === "teste") {
    d1(testSql(id, r.nome, now));
    console.log(`#${id} ${r.nome}: aviso de teste no sininho`);
    return 0;
  }
  if (cmd === "preciso") {
    const reason = rest.join(" ").trim();
    if (!reason) {
      console.error("diga o motivo");
      return 1;
    }
    d1(needSql(id, r.nome, reason, now));
    console.log(`#${id} ${r.nome}: aviso no sininho`);
    return 0;
  }
  console.error(`comando desconhecido: ${cmd}`);
  return 1;
}

process.exit(main());
