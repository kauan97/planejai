/**
 * Is the live site working? (31/12/2026, .github/workflows/vigia-site.yml, every hour, outside Cloudflare.)
 * Opens the home, one guide, the planner, one itinerary, the city's data file and the home's scripts and styles, and
 * counts the 5xx answers visitors got in the last hour. A page only counts as down when it fails twice, a minute apart.
 * The repository is public, and so are its logs and issues: no visitor address is ever printed, only counts.
 *
 *   node scripts/site-watch.mjs            → report on stdout; exit 0 fine, 1 broken
 *   CLOUDFLARE_API_TOKEN=... (optional)    → also reads the 5xx (needs Zone Analytics: Read)
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const SITE = "https://roteirosc.com.br";
export const TIMEOUT_MS = 15_000;
/** Visitors' 5xx in the last hour that count as a problem; a lone one happens (one in the week of 24–31/12/2026). */
export const MAX_5XX = 10;
const WINDOW_MIN = 65;

/** `?interno=1`: this visit never counts in our metrics. */
export const pageUrl = (path) => `${SITE}${path}${path.includes("?") ? "&" : "?"}interno=1`;

/** One live guide, a different one each hour, so all of them get a look over the days. */
export function guideOfHour(live, now) {
  const guides = Object.keys(live).filter((p) => /^\/destinos\/[^/]+\/[^/]+$/.test(p)).sort();
  return guides[Math.floor(now.getTime() / 3_600_000) % guides.length];
}

/** What is wrong with a page, or null. `h1: false`: the itinerary is built in the browser, so its HTML has no title yet. */
export function pageProblem(status, html, h1 = true) {
  if (status !== 200) return `respondeu ${status}`;
  if ((h1 && !/<h1[\s>]/i.test(html)) || !html.includes("Roteiro SC")) return "abriu sem o conteúdo esperado";
  return null;
}

/** An indexed page that asks to leave Google: the worst silent failure (31/12/2026). The tool's screens are noindex on purpose. */
const noindex = (html) => (/<meta[^>]+robots[^>]+(noindex|none)/i.test(html) ? "está com noindex: sairia do Google" : null);

export const assetsOf = (html) => [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css)/g) ?? [])];
export const dataFileOf = (html) => html.match(/\/dados\/florianopolis-[a-z0-9]+\.json/)?.[0] ?? null;

async function get(url, fetcher) {
  const res = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { "user-agent": "roteirosc-vigia/1.0" } });
  return { status: res.status, body: await res.text() };
}

const attempt = async (name, fn) => {
  try {
    const problem = await fn();
    return problem ? { name, problem } : null;
  } catch (e) {
    return { name, problem: e?.name === "TimeoutError" ? `não respondeu em ${TIMEOUT_MS / 1000} s` : "não abriu (falha de conexão)" };
  }
};

/** One round: every check at the same time. Returns the problems found. */
export async function round(guide, fetcher = fetch) {
  const page = (name, path, more, h1) =>
    attempt(name, async () => {
      const { status, body } = await get(pageUrl(path), fetcher);
      return pageProblem(status, body, h1) ?? (more ? more(body) : null);
    });
  const found = await Promise.all([
    page("Página inicial", "/", async (html) => {
      if (noindex(html)) return noindex(html);
      const assets = assetsOf(html);
      if (!assets.length) return "abriu sem os scripts do site";
      const bad = (await Promise.all(assets.map((a) => attempt(a, async () => ((await get(SITE + a, fetcher)).status === 200 ? null : "x"))))).filter(Boolean).length;
      return bad ? `${bad} de ${assets.length} scripts ou estilos não carregaram` : null;
    }),
    page("Formulário (/planejar)", "/planejar"),
    page(`Guia ${guide}`, guide, noindex),
    page("Roteiro (Florianópolis, 4 dias)", "/roteiro?destino=florianopolis&dias=4", async (html) => {
      const file = dataFileOf(html);
      if (!file) return "abriu sem o arquivo de dados da cidade";
      const { status, body } = await get(SITE + file, fetcher);
      if (status !== 200) return `o arquivo de dados da cidade respondeu ${status}`;
      try {
        JSON.parse(body);
        return null;
      } catch {
        return "o arquivo de dados da cidade veio quebrado";
      }
    }, false),
  ]);
  return found.filter(Boolean);
}

/** Only what failed both times: a hiccup is not an outage. */
export const confirmed = (first, second) => second.filter((p) => first.some((f) => f.name === p.name));

/** Visitors' 5xx by status. "eyeball": the Worker's own cache lookups answer 504 all day and mean nothing. */
export async function visitor5xx(token, now, fetcher = fetch) {
  const call = async (path, body) => {
    const res = await fetcher(`https://api.cloudflare.com/client/v4${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return res.json();
  };
  const zone = (await call(`/zones?name=${new URL(SITE).host}`)).result?.[0]?.id;
  if (!zone) throw new Error("o token não enxerga a zona");
  const out = await call("/graphql", {
    query: `query($zone: String!, $from: Time!, $to: Time!) { viewer { zones(filter: { zoneTag: $zone }) {
      httpRequestsAdaptiveGroups(limit: 50, filter: { datetime_geq: $from, datetime_leq: $to, edgeResponseStatus_geq: 500, requestSource: "eyeball" }) { count dimensions { edgeResponseStatus } } } } }`,
    variables: { zone, from: new Date(now.getTime() - WINDOW_MIN * 60_000).toISOString(), to: now.toISOString() },
  });
  const rows = out.data?.viewer?.zones?.[0]?.httpRequestsAdaptiveGroups;
  if (out.errors?.length || !rows) throw new Error("sem permissão de leitura das métricas");
  return Object.fromEntries(rows.map((r) => [r.dimensions.edgeResponseStatus, r.count]));
}

export function serverProblem(by) {
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  if (total < MAX_5XX) return null;
  return { name: "Erros do servidor", problem: `${total} respostas de erro para visitantes na última hora (${Object.entries(by).map(([s, n]) => `${s}: ${n}`).join(", ")})` };
}

export async function watch({ guide, now, token, fetcher = fetch, wait = (ms) => new Promise((r) => setTimeout(r, ms)), warn = () => {} }) {
  const first = await round(guide, fetcher);
  const problems = first.length ? (await wait(60_000), confirmed(first, await round(guide, fetcher))) : [];
  if (!token) warn("Sem CLOUDFLARE_API_TOKEN: não li os erros do servidor.");
  else
    try {
      const p = serverProblem(await visitor5xx(token, now, fetcher));
      if (p) problems.push(p);
    } catch (e) {
      // Not reading is not an outage: the page checks above still stand.
      warn(`Não li os erros do servidor: ${e?.name === "Error" ? e.message : "falha de conexão com a Cloudflare"}.`);
    }
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const live = JSON.parse(readFileSync("src/app/seo-published.json", "utf8")).paginas;
  const now = new Date();
  const problems = await watch({ guide: guideOfHour(live, now), now, token: process.env.CLOUDFLARE_API_TOKEN, warn: (m) => console.error(process.env.GITHUB_ACTIONS ? `::warning::${m}` : m) });
  console.log(problems.length ? problems.map((p) => `- ${p.name}: ${p.problem}`).join("\n") : "Tudo no ar.");
  process.exitCode = problems.length ? 1 : 0;
}
