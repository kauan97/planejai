/**
 * The Claude's side of "Pedidos ao Claude" (docs/desenho-pedidos-claude.md), on the remote D1 through wrangler:
 *
 * npm run -s pedidos-claude -- fila [--pausado]   → heartbeat + purge + the queue as JSON (the watcher, every 10 min)
 * npm run -s pedidos-claude -- ver <id>           → one request and its thread
 * npm run -s pedidos-claude -- status <id> <lido|andamento|preciso|feito|publicado|recusado> [--msg "…"] [--commit <sha>]
 *
 * `--local` uses the D1 copy of `npm run dev`. Every write also leaves the heartbeat: the panel shows the Claude
 * online while he works on a long request.
 */
import { execFileSync } from "node:child_process";
import { heartbeatSql, pruneSql, QUEUE_SQL, REQUEST_STATUSES, statusSql, type StatusUpdate } from "./claude-requests";

const where = process.argv.includes("--local") ? "--local" : "--remote";

function d1<T>(command: string): T[] {
  const out = execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--json", "--command", command], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 << 20 });
  return (JSON.parse(out) as { results: T[] }[]).at(-1)?.results ?? [];
}

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
}

type QueueRow = { id: number; body: string; deploy: number; status: string; created_at: string; updated_at: string; messages: string };

function main(): number {
  const [cmd, arg, status] = process.argv.slice(2).filter((a) => a !== "--local");
  const now = new Date();
  switch (cmd) {
    case "fila": {
      const rows = d1<QueueRow>(`${heartbeatSql(now, process.argv.includes("--pausado"))} ${pruneSql(now)} ${QUEUE_SQL}`);
      const pedidos = rows.map((r) => ({ id: r.id, deploy: r.deploy === 1, body: r.body, updated_at: r.updated_at, messages: JSON.parse(r.messages) as unknown[] }));
      console.log(JSON.stringify({ pedidos }, null, 2));
      return 0;
    }
    case "ver": {
      const id = Number(arg);
      if (!Number.isInteger(id) || id < 1) throw new Error("uso: pedidos-claude ver <id>");
      const [r] = d1<Record<string, unknown>>(`SELECT * FROM claude_requests WHERE id = ${id}`);
      if (!r) throw new Error(`pedido #${id} não existe`);
      const messages = d1<Record<string, unknown>>(`SELECT author, body, created_at FROM claude_messages WHERE request_id = ${id} ORDER BY id`);
      console.log(JSON.stringify({ ...r, messages }, null, 2));
      return 0;
    }
    case "status": {
      const id = Number(arg);
      if (!Number.isInteger(id) || id < 1 || !REQUEST_STATUSES.includes(status as never)) throw new Error("uso: pedidos-claude status <id> <lido|andamento|preciso|feito|publicado|recusado> [--msg …] [--commit sha]");
      const u: StatusUpdate = { id, status: status as StatusUpdate["status"], message: flag("--msg"), commit: flag("--commit") };
      d1(`${statusSql(u, now)} ${heartbeatSql(now, false)}`);
      console.log(`pedido #${id}: ${status}`);
      return 0;
    }
    default:
      throw new Error("uso: pedidos-claude fila [--pausado] | ver <id> | status <id> <status> [--msg …] [--commit sha]");
  }
}

try {
  process.exitCode = main();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
