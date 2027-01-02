/**
 * One person's journey as the admin shows it (tech lead, 31/12/2026, docs/desenho-painel-admin.md): the trip in a few
 * facts, how much of each day was read, what was changed and clicked, and the time spent in 4 moments. Pure.
 */
import { DESTINATION_IDS, DESTINATIONS, type DestinationId } from "@/data/destinations";
import { DEFAULTS } from "@/prototype/query";
import { CORE_KEYS, coreQuiz, partyOf } from "@/prototype/quiz";
import { decodeTrip } from "@/prototype/trip";
import { BOOKING_KIND_LABEL, BUDGET_LABEL, monthLabel, programLabel } from "@/app/admin/labels";
import { answerValue, sessions, SLOT_LABEL, type JourneyEventRow, type Stage } from "./journey";

export const STAGE_LABEL = ["Só olhou o site", "Formulário", "Quiz", "Sugestões", "Abriu o roteiro", "Baixou ou enviou"] as const;

const isDest = (id: string | null | undefined): id is DestinationId => !!id && (DESTINATION_IDS as readonly string[]).includes(id);
const isPage = (r: JourneyEventRow, path: string) => r.kind === "pagina" && !!r.page && new RegExp(`^(/es)?${path}`).test(r.page);
const isQuiz = (r: JourneyEventRow) => isPage(r, "/planejar") && !["", "0"].includes(new URLSearchParams(r.q ?? "").get("passo") ?? "");

/** The same steps as STAGE_SQL (journey.ts), one event at a time. */
export function stageOf(r: JourneyEventRow): Stage {
  const d = r.detail ?? "";
  if (r.kind === "marco" && (d === "pdf" || d.startsWith("pdf:") || d.startsWith("compartilhar"))) return 5;
  if (r.kind === "roteiro") return 4;
  if (isPage(r, "/planejar/sugestoes") || (r.kind === "marco" && d.startsWith("sugestoes"))) return 3;
  if (isQuiz(r)) return 2;
  return isPage(r, "/planejar") ? 1 : 0;
}

/** Every step the person went through; opening a shared itinerary skips the first ones. */
export function stagesSeen(rows: JourneyEventRow[]): Set<Stage> {
  return new Set(rows.map(stageOf));
}

/** Time in use: the gaps between events, without the pauses that end a session. */
export function activeMs(rows: { at: string }[]): number {
  return sessions(rows).reduce((sum, s) => sum + Date.parse(s[s.length - 1]!.at) - Date.parse(s[0]!.at), 0);
}

export function durationLabel(ms: number): string {
  const secs = Math.round(ms / 1000);
  if (secs < 1) return "menos de 1 s";
  if (secs < 60) return `${secs} s`;
  const m = Math.floor(secs / 60);
  if (m >= 60) return `${Math.floor(m / 60)} h ${m % 60} min`;
  return m < 10 && secs % 60 ? `${m} min ${secs % 60} s` : `${m} min`;
}

/** The latest query that already carries the trip. The URL leaves the defaults out, so on the quiz and after it a missing key is its default. */
function tripQueryOf(rows: JourneyEventRow[]): URLSearchParams | null {
  const last = [...rows].reverse().find((r) => isQuiz(r) || isPage(r, "/planejar/(sugestoes|montando)") || isPage(r, "/roteiro"));
  return last ? new URLSearchParams(last.q ?? "") : null;
}

export type TripFacts = { destino: DestinationId | null; place: string | null; from: string | null; who: string | null; party: string | null; when: string | null; budget: string | null; dias: number | null };

const joinAnd = (list: string[]) => (list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} e ${list[list.length - 1]}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function tripFacts(rows: JourneyEventRow[]): TripFacts {
  const q = tripQueryOf(rows);
  const shown = [...rows].reverse().find((r) => r.kind === "roteiro")?.detail?.split(" · ") ?? [];
  const get = (k: string) => q?.get(k) || null;
  const raw = get("destino") ?? shown[0] ?? (q ? DEFAULTS.destino : null);
  const destino = isDest(raw) ? raw : null;
  const com = get("com");
  const names = [destino, com].filter(isDest).map((id) => DESTINATIONS[id].name);
  const from = shown.find((s) => s.startsWith("saindo de "))?.slice(10) ?? null;
  if (!q) {
    const dias = Number(shown[1]?.match(/\d+/)?.[0]) || null;
    return { destino, place: joinAnd(names) || null, from, who: null, party: null, when: dias ? plural(dias, "dia", "dias") : null, budget: null, dias };
  }
  const adultos = Number(get("adultos") ?? DEFAULTS.adultos);
  const idosos = Number(get("idosos") ?? 0);
  const ages = (get("criancas") ?? "").split(",").filter(Boolean);
  const who = [adultos ? plural(adultos, "adulto", "adultos") : "", idosos ? plural(idosos, "idoso", "idosos") : "", ages.length ? `${ages.length === 1 ? "criança" : "crianças"} de ${joinAnd(ages)}` : ""].filter(Boolean).join(", ");
  const dias = Number(get("dias") ?? DEFAULTS.dias);
  const inicio = get("inicio")?.match(/^\d{4}-(\d{2})-(\d{2})$/);
  const month = inicio ? `${inicio[2]}/${inicio[1]}` : get("meses") ? answerValue("meses", get("meses")!) : get("feriado") === "1" ? "num feriado" : monthLabel(Number(get("mes") ?? DEFAULTS.mes));
  const money = get("orcamento");
  return {
    destino,
    place: joinAnd(names) || null,
    from,
    who,
    party: ages.length ? "Família" : /^(honeymoon|proposal)$/.test(get("ocasiao") ?? "") ? "Casal" : adultos + idosos === 1 ? "1 pessoa" : idosos ? plural(adultos + idosos, "pessoa", "pessoas") : `${adultos} adultos`,
    when: `${month ? `${month}, ` : ""}${plural(dias, "dia", "dias")}`,
    budget: money ? (BUDGET_LABEL[money] ?? answerValue("orcamento", money)) : "Não informou",
    dias,
  };
}

/** The groups a channel (`via`) falls into, by name: "ig-reel", "instagram.com" and "l.instagram.com" are all Instagram. */
export type Channel = "Instagram" | "Google" | "Guias" | "Direto" | "WhatsApp" | "PDF" | "Outros";
export function channelOf(via: string): Channel {
  const v = via.toLowerCase();
  if (/^ig(-|$)|instagram/.test(v)) return "Instagram";
  if (v.startsWith("guia")) return "Guias";
  if (/google/.test(v)) return "Google";
  if (v === "direto") return "Direto";
  if (/^wa(-|$)|whatsapp/.test(v)) return "WhatsApp";
  if (/^pdf(-|$)/.test(v)) return "PDF";
  return "Outros";
}

const CHANNEL_SENTENCE: Record<Exclude<Channel, "Outros">, string> = {
  Instagram: "veio do Instagram",
  Google: "veio do Google",
  Guias: "veio de um guia",
  Direto: "entrou direto",
  WhatsApp: "veio do WhatsApp",
  PDF: "veio pelo PDF",
};
export function channelSentence(via: string): string {
  const c = channelOf(via);
  return c === "Outros" ? `veio por “${via}”` : CHANNEL_SENTENCE[c];
}

/** Where the person came from, in words: the channel of the URL, the guide, or the itinerary's channel in the trips table. */
export function channelLabel(rows: JourneyEventRow[], tripVia: string | null = null): string | null {
  const via = rows.map((r) => new URLSearchParams(r.q ?? "").get("via")).find(Boolean) ?? null;
  const guide = rows.find((r) => r.kind === "marco" && r.detail?.startsWith("guia:"));
  const v = via ?? (guide ? null : tripVia);
  if (v) return channelSentence(v);
  return guide ? "veio de um guia" : null;
}

/** What the list says under the squares. */
export function outcome(rows: JourneyEventRow[], stage: Stage): { text: string; tone: "verde" | "cinza" | "laranja" } {
  if (stage === 5) return { text: rows.some((r) => r.kind === "marco" && /^pdf(:|$)/.test(r.detail ?? "")) ? "Baixou o PDF" : "Enviou o roteiro", tone: "verde" };
  if (stage === 4) return { text: "Abriu o roteiro", tone: "cinza" };
  if (stage === 0) return { text: "Só olhou o site", tone: "cinza" };
  return { text: ["", "Parou no formulário", "Parou no quiz", "Parou nas sugestões"][stage]!, tone: "laranja" };
}

export type DayRead = { day: number; state: "leu" | "comeco" | "apareceu" | "passou" | "nao" };
export type Reading = { days: DayRead[]; end: "chegou" | "nao" | "sem-registro"; old: boolean };

/** The events of the last trip opened (same destination and number of days: swaps redraw the same trip). */
export function lastTrip(rows: JourneyEventRow[]): { key: string; rows: JourneyEventRow[] } | null {
  let key: string | null = null;
  const by = new Map<string, JourneyEventRow[]>();
  for (const r of rows) {
    if (r.kind === "roteiro") key = (r.detail ?? "").split(" · ").slice(0, 2).join(" · ");
    if (key === null) continue;
    if (!by.has(key)) by.set(key, []);
    by.get(key)!.push(r);
  }
  return key === null ? null : { key, rows: by.get(key)! };
}

/** How much of each day of the last trip was read. Visits before 31/12/2026 only know that a day showed up. */
export function reading(rows: JourneyEventRow[]): Reading | null {
  const trip = lastTrip(rows);
  if (!trip) return null;
  const num = (r: JourneyEventRow) => Number(r.detail?.match(/^\d+/)?.[0]);
  const seen = trip.rows.filter((r) => r.kind === "dia");
  const read = new Set(trip.rows.filter((r) => r.kind === "leu").map(num));
  const ended = trip.rows.some((r) => r.kind === "fim");
  const marks = [...seen, ...trip.rows.filter((r) => r.kind === "leu")];
  const old = marks.length > 0 && !ended && !marks.some((r) => / de \d+/.test(r.detail ?? ""));
  const total = Math.min(15, Math.max(Number(trip.key.match(/ · (\d+)/)?.[1]) || 0, ...marks.map(num).filter(Number.isFinite)));
  const shown = new Set(seen.map(num));
  const days = Array.from({ length: total }, (_, i): DayRead => {
    const day = i + 1;
    return { day, state: read.has(day) ? "leu" : shown.has(day) ? (old ? "apareceu" : "comeco") : ended ? "passou" : "nao" };
  });
  return { days, end: ended ? "chegou" : old ? "sem-registro" : "nao", old };
}

export const READ_LABEL: Record<DayRead["state"], string> = { leu: "leu todo", comeco: "só o começo", apareceu: "apareceu na tela", passou: "passou direto", nao: "não viu" };

export function readingSentence(r: Reading): string {
  if (r.end === "chegou") {
    const skipped = r.days.filter((d) => d.state === "passou").length;
    if (skipped && skipped === r.days.length) return "Chegou ao fim da página sem parar em nenhum dia.";
    return skipped ? `Chegou ao fim da página, passando direto por ${skipped === 1 ? "1 dia" : `${skipped} dias`}.` : "Chegou ao fim da página.";
  }
  const furthest = Math.max(0, ...r.days.filter((d) => d.state !== "nao").map((d) => d.day));
  if (!furthest) return "Abriu o roteiro e não desceu até os dias.";
  return `Desceu até o dia ${furthest}${r.end === "nao" ? " e não chegou ao fim da página" : ""}.`;
}

export type Action = { id: number; tone: "azul" | "verde" | "laranja" | "cinza"; icon: "sliders" | "download" | "share" | "bed" | "ticket" | "send"; label: string; from?: string; text: string };

/** Swaps, edits, download, booking and ticket clicks, in order; the same click twice is one line with "2 vezes". */
export function actions(rows: JourneyEventRow[]): Action[] {
  const named = rows.some((r) => r.kind === "ingresso");
  const out: Action[] = [];
  for (const r of rows) {
    const d = r.detail ?? "";
    if (r.kind === "troca") {
      const m = d.match(/^Dia (\d+) · ([a-z]+): (.*) → (.*)$/);
      out.push(m ? { id: r.id, tone: "azul", icon: "sliders", label: `Trocou no dia ${m[1]}, ${SLOT_LABEL[m[2]!] ?? m[2]}`, from: m[3], text: m[4]! } : { id: r.id, tone: "azul", icon: "sliders", label: "Trocou", text: d });
    } else if (r.kind === "edicao") out.push({ id: r.id, tone: "azul", icon: "sliders", label: "Mudou o roteiro", text: d });
    else if (r.kind === "ingresso") out.push({ id: r.id, tone: "laranja", icon: "ticket", label: "Clicou no ingresso", text: d });
    else if (r.kind === "marco") {
      const [event, rest = ""] = d.split(/:(.*)/s);
      if (event === "pdf") out.push({ id: r.id, tone: "verde", icon: "download", label: "Baixou", text: "PDF do roteiro" });
      if (event === "pdf-app") out.push({ id: r.id, tone: "cinza", icon: "download", label: "Tentou baixar", text: "PDF, dentro do app do Instagram" });
      if (event === "compartilhar") out.push({ id: r.id, tone: "verde", icon: "share", label: "Enviou", text: "Roteiro compartilhado" });
      if (event === "copiar-link") out.push({ id: r.id, tone: "cinza", icon: "share", label: "Copiou", text: "Link do roteiro" });
      if (event === "whatsapp") out.push({ id: r.id, tone: "laranja", icon: "send", label: "Chamou no WhatsApp", text: "Hospedagem cadastrada" });
      if (event === "reserva") {
        const [kind = "", ...prog] = rest.split("-");
        if (kind === "passeio" && named) continue; // the same tap already left the attraction's name
        out.push({ id: r.id, tone: "laranja", icon: kind === "passeio" ? "ticket" : "bed", label: "Clicou em reserva", text: `${BOOKING_KIND_LABEL[kind] ?? kind}${prog.length ? ` (${programLabel(prog.join("-"))})` : ""}` });
      }
    }
  }
  const grouped = new Map<string, Action & { n: number }>();
  for (const a of out) {
    const k = `${a.label}|${a.from ?? ""}|${a.text}`;
    const g = grouped.get(k);
    if (g) g.n++;
    else grouped.set(k, { ...a, n: 1 });
  }
  return [...grouped.values()].map(({ n, ...a }) => (n > 1 ? { ...a, label: `${a.label}, ${n} vezes` } : a));
}

export type QuizAnswer = { key: string; title: string; options: { value: string; label: string; emoji: string; chosen: boolean }[]; note: string | null };

/**
 * The questions with the person's answers marked, from the last page that carries them. The ones added on 02/01/2027
 * only show when the visit answered or reached them: an older visit, of 4 questions, did not skip anything.
 */
export function quizAnswers(rows: JourneyEventRow[]): QuizAnswer[] {
  const answered = (r: JourneyEventRow) => isPage(r, "/planejar/(sugestoes|montando)");
  const list = [...rows].reverse();
  const page = list.find(answered) ?? list.find(isQuiz) ?? list.find((r) => isPage(r, "/roteiro"));
  if (!page) return [];
  const q = new URLSearchParams(page.q ?? "");
  const raw = q.get("destino") ?? DEFAULTS.destino;
  const destino = isDest(raw) ? raw : "auto";
  const screens = coreQuiz(destino, "pt", partyOf(decodeTrip(Object.fromEntries(q))));
  // Only one of the two is asked, and a pregnant traveler is never in the data: the answer tells which it was.
  if (q.get("evitar") && !q.get("inclui")) screens[screens.length - 1] = coreQuiz(destino, "pt").at(-1)!;
  const reached = Math.max(0, ...rows.filter(isQuiz).map((r) => Number(new URLSearchParams(r.q ?? "").get("passo"))));
  const shown = screens.filter((s, i) => i < CORE_KEYS.length || q.get(s.key) || reached > i);
  return shown.map((s) => {
    const v = (q.get(s.key) ?? "").split(",").filter(Boolean);
    const options = s.options.map((o) => ({ value: o.value, label: o.label, emoji: o.emoji, chosen: v.includes(o.value) }));
    const note = options.some((o) => o.chosen) ? null : v.includes("unknown") ? "Respondeu “não sei”" : isQuiz(page) && page.kind === "pagina" && !answered(page) ? "Sem resposta até aqui" : "Tanto faz, ou pulou";
    return { key: s.key, title: s.title, options, note };
  });
}

/** Which of the 3 suggestions was opened last. */
export function chosenSuggestion(rows: JourneyEventRow[]): number | null {
  const d = [...rows].reverse().find((r) => r.kind === "marco" && r.detail?.startsWith("escolha:"))?.detail;
  return Number(d?.match(/versao-(\d)/)?.[1]) || null;
}

export type Moment = { title: string; icon: "home" | "pin" | "sparkles" | "route"; ms: number; share: number; text: string; rows: JourneyEventRow[] };

const phaseOf = (r: JourneyEventRow, before: number): number => {
  if (r.kind === "marco" && r.detail?.startsWith("guia")) return 0;
  if (r.kind === "roteiro") return 3;
  if (!r.page) return before;
  if (/^(\/es)?\/planejar\/sugestoes/.test(r.page)) return 2;
  if (/^(\/es)?\/planejar/.test(r.page)) return 1;
  return /^(\/es)?\/(roteiro|r)(\/|$|\?)/.test(r.page) ? 3 : 0;
};

/** The visit in 4 moments: how long each took (the gap after each event counts for its moment) and what happened. */
export function moments(rows: JourneyEventRow[]): Moment[] {
  const parts: JourneyEventRow[][] = [[], [], [], []];
  const ms = [0, 0, 0, 0];
  let phase = 0;
  for (const s of sessions(rows))
    s.forEach((r, i) => {
      phase = phaseOf(r, phase);
      parts[phase]!.push(r);
      const next = s[i + 1];
      if (next) ms[phase]! += Date.parse(next.at) - Date.parse(r.at);
    });
  const all = ms.reduce((a, b) => a + b, 0);
  const [site, form, picks, trip] = parts as [JourneyEventRow[], JourneyEventRow[], JourneyEventRow[], JourneyEventRow[]];
  const guide = site.find((r) => r.kind === "marco" && r.detail?.startsWith("guia:"))?.detail?.replace(/^guia:(guia-)?/, "").replace(/-/g, " ");
  const steps = form.filter(isQuiz).map((r) => Number(new URLSearchParams(r.q ?? "").get("passo")));
  const suggestion = chosenSuggestion(rows);
  const did = actions(trip);
  const swaps = trip.filter((r) => r.kind === "troca" || r.kind === "edicao").length;
  const used = [
    swaps ? (swaps === 1 ? "mudou uma parada" : `fez ${swaps} mudanças`) : "",
    did.some((a) => a.text === "PDF do roteiro") ? "baixou o PDF" : "",
    did.some((a) => a.icon === "share" && a.tone === "verde") ? "enviou o roteiro" : "",
    did.some((a) => a.tone === "laranja") ? "clicou em reserva ou ingresso" : "",
  ].filter(Boolean);
  const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const texts = [
    guide ? `Leu o guia: ${guide}.` : site.length ? "Olhou a página inicial e outras páginas do site." : "Entrou direto por um link.",
    !form.length ? "Não passou pelo formulário." : picks.length || trip.length ? `Preencheu o formulário${steps.length ? " e passou pelo quiz" : ""}.` : steps.length ? `Preencheu o formulário e parou na pergunta ${Math.max(...steps)}.` : "Abriu o formulário e parou ali.",
    !picks.length ? "Não viu as sugestões." : suggestion ? `Abriu a ${suggestion}ª das três sugestões.` : "Viu as três sugestões e não abriu nenhuma.",
    !trip.length ? "Não abriu o roteiro." : used.length ? `${upper(joinAnd(used))}.` : "Só olhou, sem mudar nem clicar.",
  ];
  const heads: [string, Moment["icon"]][] = [["Conheceu o site", "home"], ["Montou a viagem", "pin"], ["Escolheu a sugestão", "sparkles"], ["Usou o roteiro", "route"]];
  return heads.map(([title, icon], i) => ({ title, icon, ms: ms[i]!, share: all ? ms[i]! / all : 0, text: texts[i]!, rows: parts[i]! }));
}
