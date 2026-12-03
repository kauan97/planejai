// Anonymous funnel, week by week (D1 table `events`, see src/app/api/evento/route.ts).
// npm run metrics            → production (remote D1)
// npm run metrics -- --local → the local copy used by `npm run dev`
import { execFileSync } from "node:child_process";

const where = process.argv.includes("--local") ? "--local" : "--remote";
const run = (sql) => JSON.parse(execFileSync("npx", ["wrangler", "d1", "execute", "roteirosc", where, "--json", "--command", sql], { encoding: "utf8" }))[0].results;

const weeks = run(`SELECT strftime('%Y-%W', day) AS week, event, SUM(n) AS n FROM events GROUP BY week, event ORDER BY week`);
const byWeek = new Map();
for (const r of weeks) byWeek.set(r.week, { ...(byWeek.get(r.week) ?? {}), [r.event]: r.n });
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "–");
console.log("Semana   início  roteiro  PDF  compart.  reserva   início→roteiro  roteiro→PDF/compart.");
for (const [week, e] of byWeek) {
  const [i, r, p, c, b] = ["inicio", "roteiro", "pdf", "compartilhar", "reserva"].map((k) => e[k] ?? 0);
  console.log(`${week}  ${String(i).padStart(6)}  ${String(r).padStart(7)}  ${String(p).padStart(3)}  ${String(c).padStart(8)}  ${String(b).padStart(7)}   ${pct(r, i).padStart(14)}  ${pct(p + c, r).padStart(20)}`);
}
console.log("\nÚltimos 28 dias, por origem (via):");
for (const r of run(`SELECT via, SUM(CASE WHEN event='inicio' THEN n END) AS inicio, SUM(CASE WHEN event='roteiro' THEN n END) AS roteiro, SUM(CASE WHEN event IN ('pdf','compartilhar') THEN n END) AS pdf_compart FROM events WHERE day >= date('now','-28 day') GROUP BY via ORDER BY roteiro DESC`))
  console.log(`${r.via.padEnd(24)} início ${r.inicio ?? 0}  roteiro ${r.roteiro ?? 0}  PDF/compart. ${r.pdf_compart ?? 0}`);
