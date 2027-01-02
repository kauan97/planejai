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
// Page loads per day (one TTFB beacon per landing in `vitals`, unsampled), last 7 Brasília days with today.
const brDayAgo = (i) => new Date(Date.now() - 3 * 3600_000 - i * 86_400_000).toISOString().slice(0, 10);
const first7 = brDayAgo(6);
const loads = new Map(run(`SELECT day, SUM(n) AS n FROM vitals WHERE metric = 'TTFB' AND day >= '${first7}' GROUP BY day`).map((r) => [r.day, r.n]));
const daily = new Map(run(`SELECT day, SUM(CASE WHEN event='inicio' THEN n END) AS inicio, SUM(CASE WHEN event IN ('pdf','compartilhar') THEN n END) AS acao FROM events WHERE day >= '${first7}' GROUP BY day`).map((r) => [r.day, r]));
// People (26/12/2026): the 30-day visitor code; itineraries without one are shown apart, never as people.
const PERSON = "visitante";
let tripsDay = new Map();
let people7 = null;
try {
  tripsDay = new Map(run(`SELECT date(created_hour || ':00:00', '-3 hours') AS day, COUNT(*) AS n, COUNT(DISTINCT ${PERSON}) AS p FROM trips WHERE created_hour >= strftime('%Y-%m-%dT%H', 'now', '-8 day') GROUP BY day`).map((r) => [r.day, r]));
  [people7] = run(`SELECT COUNT(*) AS n, COUNT(*) - COUNT(visitante) AS sem, COUNT(DISTINCT ${PERSON}) AS p, COUNT(DISTINCT CASE WHEN pdf_at IS NOT NULL OR shared_at IS NOT NULL THEN ${PERSON} END) AS kept FROM trips WHERE created_hour >= '${first7}T03'`);
} catch {
  console.log("\n(trips.visitante ainda não existe neste banco: rode as migrations)");
}
console.log("\nÚltimos 7 dias, com hoje (acesso = página carregada; navegação dentro do app não conta):");
console.log("Dia         acessos  início  roteiros  pessoas  PDF/compart.");
for (let i = 6; i >= 0; i--) {
  const day = brDayAgo(i);
  const d = daily.get(day);
  const t = tripsDay.get(day);
  console.log(`${day}  ${String(loads.get(day) ?? 0).padStart(7)}  ${String(d?.inicio ?? 0).padStart(6)}  ${String(t?.n ?? 0).padStart(8)}  ${String(t?.p ?? 0).padStart(7)}  ${String(d?.acao ?? 0).padStart(12)}${i === 0 ? "  (hoje, parcial)" : ""}`);
}
if (people7) console.log(`7 dias: ${people7.n - people7.sem} roteiros de ${people7.p} pessoas (cada pessoa uma vez na semana)${people7.sem ? `, mais ${people7.sem} sem código de visitante` : ""}; ${people7.kept} pessoas baixaram ou compartilharam (${pct(people7.kept, people7.p)}).`);

console.log("\nÚltimos 28 dias, por origem (via):");
for (const r of run(`SELECT via, SUM(CASE WHEN event='inicio' THEN n END) AS inicio, SUM(CASE WHEN event='roteiro' THEN n END) AS roteiro, SUM(CASE WHEN event IN ('pdf','compartilhar') THEN n END) AS pdf_compart FROM events WHERE day >= date('now','-28 day') GROUP BY via ORDER BY roteiro DESC`))
  console.log(`${r.via.padEnd(24)} início ${r.inicio ?? 0}  roteiro ${r.roteiro ?? 0}  PDF/compart. ${r.pdf_compart ?? 0}`);

// Where people leave between the form and the itinerary (events since 13/12/2026): each step over the one before.
const step = Object.fromEntries(run(`SELECT event, SUM(n) AS n FROM events WHERE day >= date('now','-28 day') AND day >= '2026-12-14' GROUP BY event`).map((r) => [r.event, r.n]));
const picks = Object.fromEntries(run(`SELECT detail, SUM(n) AS n FROM clicks WHERE (detail LIKE 'pergunta-%' OR detail LIKE 'versao-%') AND day >= date('now','-28 day') GROUP BY detail`).map((r) => [r.detail, r.n]));
const funnel = [["formulário", step.inicio], ...[1, 2, 3, 4, 5, 6, 7].map((n) => [`pergunta ${n}`, picks[`pergunta-${n}`]]), ["sugestões", step.sugestoes], ["escolheu uma", step.escolha], ["PDF/compart.", (step.pdf ?? 0) + (step.compartilhar ?? 0)]];
console.log("\nOnde as pessoas param (28 dias, desde 14/12/2026; % sobre quem abriu o formulário):");
if (!step.quiz && !step.sugestoes) console.log("  sem dados ainda");
else for (const [name, n] of funnel) console.log(`  ${name.padEnd(14)} ${String(n ?? 0).padStart(5)}  ${pct(n ?? 0, step.inicio)}`);
// "-barata" since lote 2 of the funnel: the version opened was visibly the cheapest. Clicks from before have no mark,
// and every category is in: it says what was opened, not whether the new order works (that is the block below).
if (step.escolha) {
  const cheap = (n) => picks[`versao-${n}-barata`] ?? 0;
  console.log(`  versão aberta: ${[1, 2, 3].map((n) => `${n}ª ${(picks[`versao-${n}`] ?? 0) + cheap(n)}`).join(" · ")} (marcada como a mais barata: ${[1, 2, 3].reduce((sum, n) => sum + cheap(n), 0)})`);
}
// Did the cheapest first help who asked for a cheap trip? `versao` is the engine's number (3 = the cheaper take), not the
// position on the screen, so before and after compare. What decides is the PDF, not the clicks.
try {
  const cheapTrips = run(`SELECT date(created_hour || ':00:00', '-3 hours', 'weekday 0', '-6 days') AS week, COUNT(*) AS n, SUM(versao = 3) AS cheap, SUM(versao = 3 AND (pdf_at IS NOT NULL OR shared_at IS NOT NULL)) AS cheap_kept, SUM(pdf_at IS NOT NULL OR shared_at IS NOT NULL) AS kept FROM trips WHERE categoria IN ('economico', 'mochileiro') AND created_hour >= strftime('%Y-%m-%dT%H', 'now', '-56 day') GROUP BY week ORDER BY week`);
  console.log("\nRoteiros Econômico e Mochileiro, por semana (segunda-feira):");
  if (!cheapTrips.length) console.log("  sem dados ainda");
  for (const r of cheapTrips) console.log(`  ${r.week}  ${String(r.n).padStart(3)} roteiros  versão 3: ${r.cheap ?? 0} (${pct(r.cheap ?? 0, r.n)}), ${r.cheap_kept ?? 0} com PDF/compart.  PDF/compart. no total: ${r.kept ?? 0} (${pct(r.kept ?? 0, r.n)})`);
} catch {
  console.log("\n(roteiros por categoria: sem leitura neste banco)");
}

// Time from the form to the first itinerary (promise: under 2 minutes) and the lighter day undone (06/12/2026:
// above 30%, the lighter day starts at 5 days instead of 4).
const tempo = run(`SELECT detail, SUM(n) AS n FROM clicks WHERE detail LIKE 'tempo-%' AND day >= date('now','-28 day') GROUP BY detail`);
const totalTempo = tempo.reduce((a, r) => a + r.n, 0);
console.log("\nTempo do formulário ao roteiro (28 dias):");
if (!totalTempo) console.log("  sem dados");
for (const k of ["tempo-0-1", "tempo-1-2", "tempo-2-5", "tempo-5-mais"]) {
  const n = tempo.find((r) => r.detail === k)?.n ?? 0;
  if (totalTempo) console.log(`  ${k.replace("tempo-", "").replace("-mais", "+").padEnd(6)} min  ${String(n).padStart(5)}  ${Math.round((100 * n) / totalTempo)}%`);
}
const [leve] = run(`SELECT SUM(CASE WHEN event='dia-leve' THEN n END) AS shown, SUM(CASE WHEN event='ritmo-normal' THEN n END) AS undone FROM events WHERE day >= date('now','-28 day')`);
console.log(`\nDia mais leve (28 dias): mostrado ${leve?.shown ?? 0}, desfeito ${leve?.undone ?? 0}${leve?.shown ? ` (${Math.round((100 * (leve.undone ?? 0)) / leve.shown)}%; acima de 30%: começar em 5 dias)` : ""}`);

// "Este lugar fechou ou está errado?" (place_reports): places with 3+ reports in 90 days. Decide by hand
// and record in data/<destino>/closed-overrides.json with a source; nothing leaves an itinerary on its own.
try {
  const reports = run(`SELECT destino, place_id, kind, SUM(n) AS n FROM place_reports WHERE day >= date('now','-90 day') GROUP BY destino, place_id, kind HAVING SUM(n) >= 3 ORDER BY n DESC`);
  console.log("\nReportes de lugar (90 dias, 3 ou mais):");
  if (!reports.length) console.log("  nenhum");
  for (const r of reports) console.log(`  ${r.destino.padEnd(20)} ${r.place_id.padEnd(40)} ${({ closed: "fechou", hours: "horário", location: "endereço", wrong: "errado" })[r.kind] ?? r.kind}  ${r.n}`);
} catch {
  console.log("\n(place_reports ainda não existe neste banco: rode as migrations)");
}

// "Esse roteiro ajudou?" (feedback): average per destination in 90 days and texts waiting for moderation.
// Approve a text to show on the site: npm run metrics -- --aprovar <id> (only texts the person allowed: publicavel = 1).
// See what was rated: https://roteirosc.com.br/r/<link_code>
const approveAt = process.argv.indexOf("--aprovar");
if (approveAt > 0) {
  const id = Number(process.argv[approveAt + 1]);
  if (!Number.isInteger(id) || id < 1) throw new Error("Uso: npm run metrics -- --aprovar <id>");
  const [row] = run(`SELECT id, publicavel, texto FROM feedback WHERE id = ${id}`);
  if (!row) throw new Error(`Avaliação #${id} não existe.`);
  if (row.publicavel !== 1 || !row.texto) throw new Error(`#${id}: a pessoa não autorizou publicar (ou não há texto). Nada mudou.`);
  run(`UPDATE feedback SET aprovado = 1 WHERE id = ${id} AND publicavel = 1`);
  console.log(`#${id} aprovado: "${row.texto}"`);
  process.exit(0);
}
try {
  const notes = run(`SELECT destino, COUNT(*) AS n, ROUND(AVG(nota), 2) AS media, SUM(link_code IS NULL) AS sem_link FROM feedback WHERE created_at >= date('now','-90 day') GROUP BY destino ORDER BY n DESC`);
  console.log("\nAvaliações (90 dias):");
  if (!notes.length) console.log("  nenhuma");
  for (const r of notes) console.log(`  ${r.destino.padEnd(20)} ${String(r.n).padStart(4)} avaliações  média ${r.media}  sem link do roteiro ${r.sem_link}`);
  // Who rated: after the PDF, a share, or reading to the last day (the box only shows after one of these).
  for (const r of run(`SELECT COALESCE(sinal, via) AS sinal, COUNT(*) AS n, ROUND(AVG(nota), 2) AS media FROM feedback WHERE created_at >= date('now','-90 day') GROUP BY 1 ORDER BY n DESC`))
    console.log(`  por sinal: ${String(r.sinal).padEnd(8)} ${r.n} avaliações  média ${r.media}`);
  const texts = run(`SELECT id, CASE WHEN length(created_at) = 10 THEN created_at ELSE strftime('%d/%m/%Y %H:%M', created_at, '-3 hours') END AS created_at, destino, dias, nota, publicavel, link_code, texto FROM feedback WHERE texto IS NOT NULL AND aprovado = 0 ORDER BY id DESC LIMIT 30`);
  if (texts.length) console.log("\nComentários sem moderação (P = pode publicar):");
  for (const r of texts)
    console.log(`  #${r.id} ${r.created_at} ${r.destino} ${r.dias ?? "?"}d nota ${r.nota}${r.publicavel ? " P" : ""}${r.link_code ? ` /r/${r.link_code}` : ""}\n     ${r.texto}`);
} catch {
  console.log("\n(feedback ainda não existe neste banco: rode as migrations)");
}

// Guide and hub visits that came from Instagram (event "guia", only sent when via starts with "ig-", 15/12/2026).
const guides = run(`SELECT via, SUM(n) AS n FROM events WHERE event='guia' AND day >= date('now','-28 day') GROUP BY via ORDER BY n DESC`);
console.log("\nGuias visitados vindos do Instagram (28 dias):");
if (guides.length === 0) console.log("  nenhum ainda");
else for (const r of guides) console.log(`  ${r.via.padEnd(24)} ${r.n}`);

// "Cadastre seu negócio" sent, by where the visit came from (event "negocio", 21/12/2026). The data itself is in /admin/negocios.
const businesses = run(`SELECT via, SUM(n) AS n FROM events WHERE event='negocio' AND day >= date('now','-28 day') GROUP BY via ORDER BY n DESC`);
console.log("\nNegócios cadastrados, por origem (28 dias):");
if (businesses.length === 0) console.log("  nenhum ainda");
else for (const r of businesses) console.log(`  ${r.via.padEnd(24)} ${r.n}`);

// Ticket links (migrations/0034_ticket_clicks.sql): taps by sight and where they came from. The sale is only in the seller's panel.
try {
  const taps = run(`SELECT place, source, SUM(n) AS n FROM ticket_clicks WHERE day >= date('now','-28 day') GROUP BY place, source ORDER BY n DESC`);
  console.log("\nCliques em ingressos (28 dias):");
  if (!taps.length) console.log("  nenhum clique ainda");
  for (const r of taps) console.log(`  ${r.place.padEnd(34)} ${r.source.padEnd(8)} ${r.n}`);
} catch {
  console.log("\n(cliques em ingressos: tabela ainda não criada neste banco)");
}

// Registered lodgings' cards (event "cadastrada", 24/12/2026, docs/desenho-hospedagem-cadastrada.md): how often each card
// was shown (once per tab and trip) and which button was tapped. The number to tell the owner.
const stays = run(`SELECT detail, SUM(n) AS n FROM clicks WHERE detail GLOB '*-exibida' OR detail GLOB '*-whatsapp' OR detail GLOB '*-anuncio' OR detail GLOB '*-ficar' GROUP BY detail`).filter((r) => !/^(hospedagem|voo|onibus|passeio|carro|esim|seguro|guia)-/.test(r.detail));
const stays28 = new Map(run(`SELECT detail, SUM(n) AS n FROM clicks WHERE day >= date('now','-28 day') AND (detail GLOB '*-exibida' OR detail GLOB '*-whatsapp' OR detail GLOB '*-anuncio' OR detail GLOB '*-ficar') GROUP BY detail`).map((r) => [r.detail, r.n]));
console.log("\nHospedagens cadastradas (28 dias | desde o início): exibida, WhatsApp, anúncio, \"Vou ficar aqui\"");
const byStay = new Map();
for (const r of stays) {
  const [, id, action] = r.detail.match(/^(.+)-(exibida|whatsapp|anuncio|ficar)$/) ?? [];
  if (!id) continue;
  const row = byStay.get(id) ?? {};
  row[action] = `${stays28.get(r.detail) ?? 0} | ${r.n}`;
  byStay.set(id, row);
}
if (byStay.size === 0) console.log("  nenhuma exibição ainda");
else for (const [id, row] of byStay) console.log(`  ${id.padEnd(26)} ${["exibida", "whatsapp", "anuncio", "ficar"].map((a) => `${a}: ${row[a] ?? "0 | 0"}`).join("  ")}`);

// Core Web Vitals in the field (table vitals, 16/12/2026): p75 per page type and device in 28 days, the number Google
// ranks by, and the share of page loads within Google's "good". The p75 is the upper bound of its bucket ("≤ 2500").
// Targets (CLAUDE.md): LCP < 2000 ms, INP < 200 ms, CLS < 0.05.
const GOOD = { LCP: 2500, INP: 200, CLS: 0.1, TTFB: 800 };
try {
  const rows = run(`SELECT metric, page, device, upto, SUM(n) AS n FROM vitals WHERE day >= date('now','-28 day') GROUP BY metric, page, device, upto ORDER BY upto`);
  console.log("\nCore Web Vitals em campo (28 dias; p75 e % dentro do \"bom\" do Google):");
  if (!rows.length) console.log("  sem dados ainda");
  const groups = new Map();
  for (const r of rows) {
    const key = `${r.page}|${r.device}`;
    if (!groups.has(key)) groups.set(key, {});
    (groups.get(key)[r.metric] ??= []).push(r);
  }
  const LAST = { LCP: 10000, INP: 1000, CLS: 0.5, TTFB: 3000 };
  const fmt = (m, v) => (v >= 1e9 ? `>${m === "CLS" ? LAST[m] : `${LAST[m]} ms`}` : `≤${m === "CLS" ? v : `${v} ms`}`);
  for (const [key, metrics] of [...groups].sort()) {
    const [page, device] = key.split("|");
    const cells = ["LCP", "INP", "CLS", "TTFB"].map((m) => {
      const buckets = metrics[m];
      if (!buckets) return `${m} –`;
      const total = buckets.reduce((a, b) => a + b.n, 0);
      let cum = 0;
      const p75 = buckets.find((b) => (cum += b.n) >= 0.75 * total).upto;
      const good = buckets.filter((b) => b.upto <= GOOD[m]).reduce((a, b) => a + b.n, 0);
      return `${m} ${fmt(m, p75)} (${Math.round((100 * good) / total)}% bom, n=${total})`;
    });
    console.log(`  ${page.padEnd(9)} ${device.padEnd(10)} ${cells.join("  ")}`);
  }
} catch {
  console.log("\n(vitals ainda não existe neste banco: rode as migrations)");
}
