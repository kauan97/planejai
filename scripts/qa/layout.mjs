#!/usr/bin/env node
/**
 * Layout guard (02/12/2026): every screen of both journeys (the planner and the guides), on the main phones,
 * tablets and desktops, in the three engines that matter: WebKit (Safari, and Chrome/any browser on iOS),
 * Chromium (Chrome/Edge/Samsung on Android and desktop) and Firefox. Asked by the tech lead after buttons
 * and text overlapped on an iPhone 12: "esse tipo de erro não pode acontecer".
 *
 *   npm run qa:layout                     # against http://localhost:3000 (npm run dev, or QA_URL)
 *   QA_URL=http://localhost:8787 npm run qa:layout      # the production build (npm run preview)
 *   QA_ONLY=roteiro npm run qa:layout     # screens whose name contains "roteiro"
 *   QA_DEVICE=iPhone npm run qa:layout    # devices whose name contains "iPhone"
 *
 * Checks on each screen × device:
 *   1. no sideways scroll;
 *   2. no overlap between visible controls, headings and labels (layers on purpose excluded: fixed/sticky
 *      bars, open menus and pop-overs);
 *   3. no control cut by the screen edge (outside horizontal scrollers);
 *   4. no text spilling out of a nowrap button, chip or badge;
 *   4c. no controls covering each other over the same photo or card, and no icon alone on a line;
 *   6. no control left alone on the last line of a wrapping row of 2–4 controls ("Ajuda" under
 *      "Personalizar" and "Desfazer", 09/12/2026); a row may opt out with data-qa-wrap="ok";
 *   7. no short button label (≤ 24 characters) broken over two lines;
 *   8. a connector between two cards (data-qa-link) sits halfway between them (±6 px) and its rail
 *      (data-qa-rail) lines up with the cards' markers (data-qa-dot, ±3 px);
 *   9. a collapsed preview (data-qa-preview) keeps nothing focusable in its hidden part (inert);
 *   5. (warning) touch targets under 32 px on phones.
 * States (09/12/2026): also after a swap (Desfazer on the bar), with day 2 collapsed and opened, in the
 * dark theme, and on a 375×660 phone (Safari with its bars showing).
 * Output: .cache/qa/layout/<timestamp>/report.md and an annotated full-page screenshot per failure.
 * Exit code 1 on any failure. WebKit needs two system libraries on Linux (see the warning it prints).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices, firefox, webkit } from "playwright";

const BASE = (process.env.QA_URL ?? "http://localhost:3000").replace(/\/$/, "");
const ONLY = process.env.QA_ONLY ?? "";
const DEVICE = process.env.QA_DEVICE ?? ""; // devices whose name contains it, e.g. QA_DEVICE=iPhone
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const OUT = join(".cache", "qa", "layout", stamp);
mkdirSync(OUT, { recursive: true });

const TRIP = "destino=florianopolis&de=4106902&dias=4&mes=1&adultos=2&criancas=5,9&categoria=conforto";
// Many Personalizar answers: the badge reaches two digits, the widest bar (09/12/2026).
const TUNED = `${TRIP}&ritmo=calm&comida=raiz,local&noite=quiet&ocasiao=family&lugares=beach,nature&manha=early&transp=rental_car&conhece=first`;
const VINHOS = "destino=urubici&de=4106902&dias=5&mes=7&chegada=own_car&lugares=gastronomy&inclui=winery";
const URUBICI = "destino=urubici&de=4106902&dias=4&mes=5&adultos=2&lugares=nature&categoria=conforto";

/** Devices: Playwright's descriptors (viewport, DPR, touch, user agent), each on its real engine. */
const MATRIX = [
  { name: "iPhone SE", engine: "webkit", device: devices["iPhone SE"] },
  { name: "iPhone 12", engine: "webkit", device: devices["iPhone 12"] },
  { name: "iPhone 14 Pro Max", engine: "webkit", device: devices["iPhone 14 Pro Max"] },
  { name: "iPad", engine: "webkit", device: devices["iPad (gen 7)"] },
  { name: "Galaxy 360", engine: "chromium", device: devices["Galaxy S8"] },
  { name: "Pixel 7", engine: "chromium", device: devices["Pixel 7"] },
  { name: "Android 320", engine: "chromium", device: { ...devices["Galaxy S9+"], viewport: { width: 320, height: 640 } } },
  { name: "Desktop 1280", engine: "chromium", device: { viewport: { width: 1280, height: 800 } } },
  { name: "Desktop 1440", engine: "chromium", device: { viewport: { width: 1440, height: 900 } } },
  { name: "Firefox 1440", engine: "firefox", device: { viewport: { width: 1440, height: 900 } } },
  { name: "Firefox celular", engine: "firefox", device: { viewport: { width: 390, height: 844 } } },
  // Safari with its address and tab bars showing (09/12/2026): the screen the tech lead actually sees.
  { name: "iPhone barras 375x660", engine: "webkit", device: { ...devices["iPhone 12"], viewport: { width: 375, height: 660 } } },
];

/** Screens of both journeys; `ready` waits for client-rendered content, `act` opens menus and panels. */
const SCREENS = [
  { name: "home", path: "/" },
  { name: "cadastro-negocio", path: "/cadastre-seu-negocio", ready: "form" },
  // The error screens (31/12/2026): `broken` makes the page's own code throw, no test route needed.
  { name: "erro", path: `/roteiro?${TRIP}`, broken: true, ready: "[role=alert] h1", timeout: 25000 },
  { name: "erro-es-escuro", path: `/es/roteiro?${TRIP}`, broken: true, dark: true, ready: "[role=alert] h1", timeout: 25000 },
  { name: "formulario", path: `/planejar?${TRIP}`, ready: "[aria-labelledby=quando]" },
  // Nothing about dates: the card opens on departure and return (10/12/2026).
  { name: "formulario-sem-datas", path: "/planejar?destino=bombinhas&dias=4", ready: "[aria-labelledby=quando] button[aria-haspopup=dialog]" },
  {
    name: "formulario-calendario",
    path: "/planejar?destino=bombinhas&dias=4",
    ready: "[aria-labelledby=quando] button[aria-haspopup=dialog]",
    act: async (p) => {
      // O clique antes da hidratação se perde: repete até o calendário abrir.
      const day = p.locator("[role=dialog] [data-day]").first();
      for (let i = 0; i < 10 && !(await day.count()); i++) {
        await p.locator("[aria-labelledby=quando] button[aria-haspopup=dialog]").first().click();
        await day.waitFor({ timeout: 1500 }).catch(() => {});
      }
      await day.waitFor();
    },
  },
  {
    name: "formulario-reserva-aberta",
    path: `/planejar?${TRIP}`,
    ready: "[aria-labelledby=quando]",
    act: async (p) => {
      const b = p.getByRole("button", { name: /Já tenho/i }).first();
      if (await b.count()) await b.click();
    },
  },
  { name: "quiz", path: `/planejar?${TRIP}&passo=1`, ready: "main" },
  { name: "quiz-comida", path: `/planejar?${TRIP}&passo=5`, ready: "main" },
  { name: "quiz-ultima", path: `/planejar?${TRIP}&passo=7`, ready: "main" },
  { name: "montando", path: `/planejar/montando?${TRIP}`, ready: "h1[class*=buildTitle]" },
  { name: "sugestoes", path: `/planejar/sugestoes?${TRIP}`, ready: "a[href*='/roteiro']", timeout: 25000 },
  { name: "roteiro", path: `/roteiro?${TRIP}`, ready: "[id^=parada-]", timeout: 30000 },
  {
    name: "roteiro-menu-aberto",
    path: `/roteiro?${TRIP}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => {
      // The stop menu is a <dialog> (06/12/2026): a bottom sheet on the phone, a dropdown on wider screens.
      await p.evaluate(() => {
        const button = document.querySelector("[id^=parada-] button[aria-haspopup=dialog]");
        button?.scrollIntoView({ block: "center" });
        button?.click();
      });
      await p.waitForTimeout(400);
    },
  },
  {
    name: "roteiro-personalizar",
    path: `/roteiro?${TRIP}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => {
      const b = p.getByRole("button", { name: /Personalizar/i }).first();
      if (await b.count()) await b.click();
    },
  },
  // A paid program on the card, with price and route on one line (the booking link is hidden until a ticket partner approves us), and the offer in the Resumo (14/12/2026).
  ...["", "/es"].flatMap((lang) => [
    { name: `roteiro-passeio${lang ? "-es" : ""}`, path: `${lang}/roteiro?destino=balneario-camboriu&de=3550308&dias=5&mes=1&adultos=2&inclui=boat`, ready: "[id^=parada-]", timeout: 30000 },
    { name: `roteiro-passeio-oferta${lang ? "-es" : ""}`, path: `${lang}/roteiro?destino=balneario-camboriu&de=3550308&dias=5&mes=1&adultos=2`, ready: "[id^=parada-]", timeout: 30000, act: async (p) => {
      // On the phone the Resumo starts folded.
      const peek = p.locator("#resumo button[aria-expanded='false']").first();
      if ((await peek.count()) && (await peek.isVisible())) await peek.click();
      await p.locator("#passeio-titulo").waitFor({ timeout: 15000 });
    } },
  ]),
  // The longest chip of the panel, "Não, dias cheios e bar após o jantar", left its card (tech lead, 13/12/2026).
  ...["", "/es"].map((lang) => ({
    name: `roteiro-personalizar-chip-longo${lang ? "-es" : ""}`,
    path: `${lang}/roteiro?${TRIP.replace("&criancas=5,9", "").replace("dias=4", "dias=6")}&ritmo=intense&noite=live_music`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => {
      const b = p.getByRole("button", { name: /Personali[zs]ar/i }).first();
      if (await b.count()) await b.click();
    },
  })),
  {
    name: "roteiro-resumo",
    path: `/roteiro?${TRIP}`,
    ready: "#resumo",
    timeout: 30000,
    act: async (p) => p.evaluate(() => document.getElementById("resumo")?.scrollIntoView({ block: "start" })),
  },
  // Registered lodging's card (24/12/2026): a couple in Bombinhas, opened by the approval e-mail's #stay- link.
  { name: "roteiro-cadastrada", path: "/roteiro?destino=bombinhas&de=3550308&adultos=2&dias=4&mes=1#stay-refugio-chales", ready: "article[aria-labelledby^=stay-]", timeout: 30000 },
  { name: "roteiro-cadastrada-es", path: "/es/roteiro?destino=bombinhas&de=3550308&adultos=2&dias=4&mes=1#stay-refugio-chales", ready: "article[aria-labelledby^=stay-]", timeout: 30000 },
  { name: "roteiro-urubici", path: `/roteiro?${URUBICI}`, ready: "[id^=parada-]", timeout: 30000 },
  // Serra, second base (12/12/2026): the wineries of São Joaquim and the day trip that comes in by itself.
  { name: "sugestoes-recomende", path: "/planejar/sugestoes?rec=1&de=4113700&dias=5&mes=6&orcamento=4000&categoria=economico&lugares=gastronomy,nature", ready: "a[href*='/roteiro']", timeout: 25000 },
  { name: "sugestoes-vinhos", path: `/planejar/sugestoes?${VINHOS}`, ready: "a[href*='/roteiro']", timeout: 25000 },
  { name: "roteiro-vinhos", path: `/roteiro?${VINHOS}&versao=vinhos`, ready: "[id^=parada-]", timeout: 30000 },
  // States the tech lead hit on an iPhone (09/12/2026): the bar after an edit, day 2 collapsed and opened.
  {
    name: "roteiro-trocado",
    path: `/roteiro?${TUNED}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => {
      await p.evaluate(() => {
        document.querySelector("[aria-label^='Trocar ']")?.click();
      });
      await p.waitForTimeout(600);
      // A swap that edits a pinned stop asks first: confirm it.
      await p.evaluate(() => [...document.querySelectorAll("[id^=confirmar-] button")].find((x) => /Trocar/.test(x.textContent || ""))?.click());
      await p.waitForTimeout(800);
      await p.evaluate(() => document.querySelector("[class*=tripToolbar]")?.scrollIntoView({ block: "center" }));
    },
  },
  {
    name: "roteiro-dia2",
    path: `/roteiro?${TRIP}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => p.evaluate(() => document.getElementById("dia-2")?.scrollIntoView({ block: "start" })),
  },
  {
    name: "roteiro-dia2-aberto",
    path: `/roteiro?${TRIP}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    act: async (p) => {
      await p.evaluate(() => {
        const day = document.getElementById("dia-2");
        day?.querySelector("button[aria-expanded=false]")?.click();
        day?.scrollIntoView({ block: "start" });
      });
      await p.waitForTimeout(400);
    },
  },
  { name: "escuro-roteiro", path: `/roteiro?${TRIP}`, ready: "[id^=parada-]", timeout: 30000, dark: true },
  {
    name: "escuro-roteiro-dia2",
    path: `/roteiro?${TRIP}`,
    ready: "[id^=parada-]",
    timeout: 30000,
    dark: true,
    act: async (p) => p.evaluate(() => document.getElementById("dia-2")?.scrollIntoView({ block: "start" })),
  },
  { name: "escuro-home", path: "/", dark: true },
  { name: "escuro-guia", path: "/destinos/florianopolis/o-que-fazer", dark: true },
  { name: "viagens", path: "/viagens", ready: "main" },
  { name: "destinos", path: "/destinos" },
  { name: "hub-floripa", path: "/destinos/florianopolis" },
  { name: "hub-bc", path: "/destinos/balneario-camboriu" },
  { name: "guia-o-que-fazer", path: "/destinos/florianopolis/o-que-fazer" },
  { name: "guia-3-dias", path: "/destinos/balneario-camboriu/3-dias" },
  // Ticket buttons (28/12/2026): inside the place cards of a guide. /ig has none since 30/12/2026.
  { name: "guia-ingressos", path: "/destinos/balneario-camboriu/com-criancas" },
  { name: "ig", path: "/ig" },
  { name: "guia-feriados", path: "/destinos/santa-catarina/feriados-2027" },
  { name: "guia-onde-ficar", path: "/destinos/urubici/onde-ficar" },
  { name: "lugar-praia", path: "/destinos/florianopolis/praia-da-joaquina" },
  // The same screens with a trip saved on the device (the bar gains "Minhas viagens").
  { name: "salvo-home", path: "/", saved: true },
  { name: "salvo-formulario", path: `/planejar?${TRIP}`, ready: "[aria-labelledby=quando]", saved: true },
  { name: "salvo-roteiro", path: `/roteiro?${TRIP}`, ready: "[id^=parada-]", timeout: 30000, saved: true },
  { name: "salvo-guia", path: "/destinos/florianopolis/onde-ficar", saved: true },
  { name: "salvo-hub", path: "/destinos/florianopolis", saved: true },
  { name: "salvo-es", path: "/es", saved: true },
  { name: "lugar-atracao", path: "/destinos/balneario-camboriu/parque-unipraias" },
  { name: "sobre", path: "/sobre" },
  { name: "termos", path: "/termos" },
  { name: "es-home", path: "/es" },
  // E3 (19/12/2026): from abroad by car, with a child: border leg, "Antes de cruzar" lines and the ≈ US$ under the total.
  { name: "es-roteiro-exterior", path: "/es/roteiro?de=ext-buenos-aires&destino=florianopolis&dias=5&mes=1&chegada=own_car&criancas=7", ready: "[id^=parada-]", timeout: 30000 },
];

/**
 * The home's main button is whole on the first screen at every usual window height (tech lead, 13/12/2026: cut on a
 * notebook with the bookmarks bar, 1510×741). Browser bars already taken off the heights below.
 */
const HOME_WINDOWS = {
  desktop: [[1920, 945], [1510, 741], [1440, 789], [1366, 633], [1280, 593], [1024, 640]],
  phone: [[414, 720], [390, 664], [375, 553], [360, 560], [320, 454]],
};
async function heroButtonHidden(page, isPhone) {
  const before = page.viewportSize();
  const problems = [];
  for (const [width, height] of HOME_WINDOWS[isPhone ? "phone" : "desktop"]) {
    await page.setViewportSize({ width, height });
    const bottom = await page.evaluate(() => {
      scrollTo(0, 0);
      const el = [...document.querySelectorAll("main button[type=submit], main a[class*=btn]")].find((x) => /Montar minha viagem|Armar mi viaje/.test(x.textContent ?? ""));
      return el ? el.getBoundingClientRect().bottom : null;
    });
    if (bottom === null || bottom > height - 8) problems.push({ kind: "botão principal fora da primeira tela", detail: `${width}×${height}: ${bottom === null ? "não achado" : `termina em ${Math.round(bottom)}px`}`, boxes: [] });
  }
  await page.setViewportSize(before);
  return problems;
}

/** Runs in the page: returns the problems found, with the boxes to draw. */
function inspect(isPhone) {
  const problems = [];
  const W = document.documentElement.clientWidth;
  const sx = scrollX;
  const sy = scrollY;
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + sx, y: r.top + sy, w: r.width, h: r.height };
  };
  const label = (el) => {
    const t = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40);
    const c = (el.className && typeof el.className === "string" ? el.className : "").split(/\s+/).map((x) => x.replace(/^.*__/, "").replace(/_.*$/, "")).filter(Boolean).slice(0, 2).join(".");
    return `<${el.tagName.toLowerCase()}${c ? "." + c : ""}> "${t}"`;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    // Inert content is out of reach on purpose (a collapsed day's preview, cut off below its fade).
    if (el.closest("[inert]")) return false;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false;
      // A closed <details> hides all but its own summary (a summary nested deeper inside it is hidden too).
      if (e.tagName === "DETAILS" && !e.open && e !== el && el.closest("summary")?.parentElement !== e) return false;
    }
    return true;
  };
  /** A layer on purpose: sticky/fixed bars, absolutely placed pop-overs and badges over photos. */
  const layered = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const p = getComputedStyle(e).position;
      if (p === "fixed" || p === "sticky" || p === "absolute") return true;
    }
    return false;
  };
  const inScroller = (el) => {
    for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
      const o = getComputedStyle(e).overflowX;
      if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return true;
    }
    return false;
  };

  // 1. Sideways scroll.
  const extra = document.documentElement.scrollWidth - W;
  if (extra > 1) problems.push({ kind: "rolagem lateral", detail: `${extra}px além da tela` });

  const controls = [...document.querySelectorAll("a, button, input, select, textarea, summary, [role=button], h1, h2, h3, label")].filter(visible);

  // 2. Overlaps between flowing elements (pairs where neither contains the other).
  // Each line box on its own: a link that wraps to two lines has one rectangle per line (its bounding box
  // would span both lines and "touch" the neighbor that sits next to its first line).
  const rects = (el) => [...el.getClientRects()].filter((r) => r.width > 1 && r.height > 1).map((r) => ({ x: r.left + sx, y: r.top + sy, w: r.width, h: r.height }));
  const flow = controls.filter((el) => !layered(el)).map((el) => ({ el, rs: rects(el) }));
  for (let i = 0; i < flow.length; i++) {
    for (let j = i + 1; j < flow.length; j++) {
      const a = flow[i];
      const b = flow[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      let worst = null;
      for (const ra of a.rs)
        for (const rb of b.rs) {
          const ix = Math.min(ra.x + ra.w, rb.x + rb.w) - Math.max(ra.x, rb.x);
          const iy = Math.min(ra.y + ra.h, rb.y + rb.h) - Math.max(ra.y, rb.y);
          if (ix > 2 && iy > 2 && (!worst || ix * iy > worst.ix * worst.iy)) worst = { ix, iy, ra, rb };
        }
      if (worst) problems.push({ kind: "sobreposição", detail: `${label(a.el)} × ${label(b.el)} (${Math.round(worst.ix)}×${Math.round(worst.iy)}px)`, boxes: [worst.ra, worst.rb] });
    }
  }

  // 2b. Controls laid over the same box (a photo's "i" over the slide dots, 06/12/2026): absolute controls
  // that share a positioned parent must not cover each other either. Fixed and sticky bars stay out.
  const pinned = (el) => {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const p = getComputedStyle(e).position;
      if (p === "fixed" || p === "sticky") return true;
    }
    return false;
  };
  const overlays = controls.filter((el) => layered(el) && !pinned(el) && /^(A|BUTTON|SUMMARY)$/.test(el.tagName));
  for (let i = 0; i < overlays.length; i++)
    for (let j = i + 1; j < overlays.length; j++) {
      const a = overlays[i];
      const b = overlays[j];
      if (a.contains(b) || b.contains(a) || a.offsetParent !== b.offsetParent) continue;
      if (a.closest("details[open] > :not(summary), dialog[open]") || b.closest("details[open] > :not(summary), dialog[open]")) continue; // an open pop-over
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (ix > 2 && iy > 2) problems.push({ kind: "sobreposição (camada)", detail: `${label(a)} × ${label(b)} (${Math.round(ix)}×${Math.round(iy)}px)`, boxes: [box(a), box(b)] });
    }

  // 2c. An icon alone on a line (06/12/2026, tech lead: "fazer quebrar o texto e não os ícones"): an inline
  // icon must sit on the first line of the text that follows it, or on the last line of the text before it.
  const lineRects = (n) => {
    if (n.nodeType === 3) {
      const r = document.createRange();
      r.selectNodeContents(n);
      return [...r.getClientRects()].filter((x) => x.width > 0.5);
    }
    return n.nodeType === 1 ? [...n.getClientRects()].filter((x) => x.width > 0.5) : [];
  };
  const textOf = (n) => (n && (n.nodeType === 3 || n.nodeType === 1) ? n.textContent.trim() : "");
  for (const svg of document.querySelectorAll("svg")) {
    const parent = svg.parentElement;
    if (!parent || !visible(svg)) continue;
    const ir = svg.getBoundingClientRect();
    if (ir.width > 28 || ir.height > 28) continue; // an illustration, not an inline icon
    const ps = getComputedStyle(parent);
    const row = (ps.display.includes("flex") && !ps.flexDirection.startsWith("column")) || /^(inline|block|inline-block)$/.test(ps.display);
    if (!row) continue;
    let next = svg.nextSibling;
    while (next && !textOf(next)) next = next.nextSibling;
    let prev = svg.previousSibling;
    while (prev && !textOf(prev)) prev = prev.previousSibling;
    const cy = (ir.top + ir.bottom) / 2;
    const onLine = (r) => r && cy >= r.top - 3 && cy <= r.bottom + 3;
    const after = next ? lineRects(next) : [];
    const before = prev ? lineRects(prev) : [];
    if (after.length && !onLine(after[0]) && !(before.length && onLine(before.at(-1)))) {
      problems.push({ kind: "ícone separado do texto", detail: label(parent), boxes: [box(parent)] });
    } else if (!after.length && before.length && !onLine(before.at(-1))) {
      problems.push({ kind: "ícone separado do texto", detail: label(parent), boxes: [box(parent)] });
    }
  }

  // 3. Cut by the screen edge (pop-overs included: an open menu must fit the screen too).
  for (const el of controls) {
    if (inScroller(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) problems.push({ kind: "fora da tela", detail: `${label(el)} (${Math.round(r.left)}–${Math.round(r.right)} de ${W}px)`, boxes: [box(el)] });
  }

  // 4. Text spilling out of a nowrap box (an ellipsis on purpose is fine).
  for (const el of document.querySelectorAll("a, button, summary, span, strong, li")) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if (s.whiteSpace !== "nowrap" || s.textOverflow === "ellipsis" || s.overflowX === "hidden" || s.overflowX === "clip") continue;
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && !inScroller(el)) {
      problems.push({ kind: "texto vazando", detail: `${label(el)} (${el.scrollWidth} > ${el.clientWidth}px)`, boxes: [box(el)] });
    }
  }

  // 4c. A control past the right edge of its own card (the chip is wide enough for its text, so 4 does not see it).
  for (const el of controls) {
    const card = el.closest("[class*=tuneGroup], [class*=Card], [class*=card]");
    if (!card || card === el || inScroller(el) || getComputedStyle(el).position === "absolute") continue;
    const r = el.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (c.width > 0 && r.left < c.right && r.right > c.right + 1) problems.push({ kind: "saindo do cartão", detail: `${label(el)} (${Math.round(r.right - c.right)}px além)`, boxes: [box(el)] });
  }

  // 4a. With a mouse there is no swipe: a sideways scroller whose content runs past its edge hides it
  // (the long weekends on the form were cut on desktop). Phones are fine: swiping is expected there.
  // Not in Firefox: Playwright's headless Firefox hides every scrollbar (computed scrollbar-width is always
  // "none"), so the check would flag rows whose bar is visible in a real browser.
  // A slider with visible arrows (aria-controls pointing at it, GuideSlider) is the mouse's way through.
  const hasArrows = (el) => Boolean(el.id) && [...document.querySelectorAll(`[aria-controls="${el.id}"]`)].some((b) => visible(b));
  if (matchMedia("(hover: hover) and (pointer: fine)").matches && !/Firefox\//.test(navigator.userAgent)) {
    for (const el of document.querySelectorAll("body *")) {
      const s = getComputedStyle(el);
      // A visible scrollbar is a fine affordance; only a hidden one hides content.
      if ((s.overflowX === "auto" || s.overflowX === "scroll") && s.scrollbarWidth === "none" && el.scrollWidth > el.clientWidth + 2 && visible(el) && !el.closest("[data-scroll-ok]") && !hasArrows(el)) {
        problems.push({ kind: "conteúdo escondido na rolagem lateral (desktop)", detail: `${label(el)} (${el.scrollWidth} > ${el.clientWidth}px)`, boxes: [box(el)] });
      }
    }
  }

  // 4b. Round markers stay round (the stop number on the itinerary: once an oval with a 16 px number).
  for (const el of document.querySelectorAll("[class*=stopDot]")) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - r.height) > 1) problems.push({ kind: "marcador ovalado", detail: `${label(el)} (${Math.round(r.width)}×${Math.round(r.height)}px)`, boxes: [box(el)] });
  }

  // 6. A control alone on the last line of a short wrapping row (09/12/2026: "Ajuda" dropped under
  // "Personalizar" and "Desfazer" on an iPhone). Rows of 2–4 controls only: a long chip list may wrap freely.
  // Button-like only (a border or a fill): a wrapping row of plain text links reads as a list.
  const buttonLike = (el) => {
    const t = el.matches("a, button, summary, [role=button]") ? el : el.querySelector(":scope > a, :scope > button, :scope > summary, :scope > [role=button]");
    if (!t) return false;
    const st = getComputedStyle(t);
    return parseFloat(st.borderTopWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(st.backgroundColor);
  };
  const isCtl = buttonLike;
  for (const row of document.querySelectorAll("body *")) {
    if (row.closest("[data-qa-wrap=ok]")) continue;
    const rs = getComputedStyle(row);
    if (!rs.display.includes("flex") || rs.flexWrap !== "wrap" || rs.flexDirection.startsWith("column")) continue;
    const items = [...row.children].filter((c) => visible(c) && isCtl(c) && !["absolute", "fixed"].includes(getComputedStyle(c).position));
    if (items.length < 2 || items.length > 4) continue;
    const lines = [];
    for (const it of items) {
      const top = Math.round(it.getBoundingClientRect().top);
      const line = lines.find((l) => Math.abs(l.top - top) <= 4);
      if (line) line.items.push(it);
      else lines.push({ top, items: [it] });
    }
    if (lines.length < 2) continue;
    lines.sort((a, b) => a.top - b.top);
    const last = lines.at(-1);
    // A lone item stretched across the row is a deliberate full-width button, not a leftover.
    const stretched = last.items[0].getBoundingClientRect().width >= row.getBoundingClientRect().width * 0.85;
    if (last.items.length === 1 && lines.at(-2).items.length >= 2 && !stretched)
      problems.push({ kind: "controle sozinho na linha", detail: `${label(last.items[0])} em ${label(row)}`, boxes: [box(row)] });
  }

  // 7. A short button label broken over two lines ("Ver o dia", "Ajuda"): count the text's line boxes.
  for (const el of document.querySelectorAll("button, summary, [role=button], a[class*=btn], a[class*=Btn], a[class*=chip], a[class*=Chip]")) {
    if (!visible(el) || el.closest("[data-qa-wrap=ok]")) continue;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    // Cards (a quiz option with its emoji on top, 64 px+) wrap a long label by design.
    if (!text || text.length > 24 || el.getBoundingClientRect().height >= 64) continue;
    // Per piece of text: an emoji stacked over its label on purpose (quiz cards) is two pieces, not a broken label.
    let lineCount = 0;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || !visible(n.parentElement)) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      const tops = [...r.getClientRects()].filter((x) => x.width > 1).map((x) => x.top).sort((x, y) => x - y);
      // A new line starts more than half a line below.
      const half = parseFloat(getComputedStyle(n.parentElement).fontSize) * 0.6;
      lineCount = Math.max(lineCount, tops.reduce((c, top, i) => (i && top - tops[i - 1] > half ? c + 1 : c), tops.length ? 1 : 0));
    }
    if (lineCount > 1) problems.push({ kind: "rótulo quebrado", detail: label(el), boxes: [box(el)] });
  }

  // 8. A connector between two cards belongs to neither (09/12/2026: "~3 h livres" read as part of the stop
  // below): halfway between the card above and the card below, and its rail on the cards' markers.
  // A card's visible extent: its painted content, not its bottom padding (the stop keeps its spacing there).
  const extent = (el) => {
    let top = Infinity;
    let bottom = -Infinity;
    let who = "";
    const take = (r, what) => {
      if (r.width < 1 || r.height < 1) return;
      top = Math.min(top, r.top);
      if (r.bottom > bottom) who = what;
      bottom = Math.max(bottom, r.bottom);
    };
    // What is painted, not tap areas: a 44 px summary is taller than its text.
    const clipped = (node, r) => {
      for (let e = node.parentElement; e && e !== el.parentElement; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.overflow === "visible" && s.overflowY === "visible") continue;
        const c = e.getBoundingClientRect();
        if (r.bottom <= c.top + 1 || r.top >= c.bottom - 1) return true;
      }
      return false;
    };
    for (const d of el.querySelectorAll("svg, img")) {
      if (!visible(d) || ["absolute", "fixed"].includes(getComputedStyle(d).position)) continue;
      const r = d.getBoundingClientRect();
      if (!clipped(d, r)) take(r, label(d.parentElement));
    }
    // Text sits in line boxes taller than its icons: measure the text itself too.
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim() || !visible(n.parentElement)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      for (const r of range.getClientRects()) if (!clipped(n.parentElement, r)) take(r, label(n.parentElement));
    }
    return { top, bottom, who };
  };
  const cards = [...document.querySelectorAll("[data-qa-card]")].filter(visible).map(extent).filter((r) => r.bottom > r.top);
  const dots = [...document.querySelectorAll("[data-qa-dot]")].filter(visible).map((el) => el.getBoundingClientRect());
  for (const link of document.querySelectorAll("[data-qa-link]")) {
    if (!visible(link)) continue;
    const r = link.getBoundingClientRect();
    const above = cards.filter((c) => c.bottom <= r.top + 1).sort((a, b) => b.bottom - a.bottom)[0];
    const below = cards.filter((c) => c.top >= r.bottom - 1).sort((a, b) => a.top - b.top)[0];
    // Only the stops right next to it (a hidden or collapsed stop leaves the nearest visible one far away).
    if (above && below && r.top - above.bottom < 80 && below.top - r.bottom < 80) {
      const up = r.top - above.bottom;
      const down = below.top - r.bottom;
      if (Math.abs(up - down) > 6) problems.push({ kind: "conector fora do meio", detail: `${Math.round(up)}px acima × ${Math.round(down)}px abaixo (acima: ${above.who})`, boxes: [box(link)] });
    }
    const rail = link.querySelector("[data-qa-rail]");
    if (rail && dots.length) {
      const rr = rail.getBoundingClientRect();
      const cx = (rr.left + rr.right) / 2;
      const near = dots.reduce((best, d) => (Math.abs(d.top - r.top) < Math.abs(best.top - r.top) ? d : best));
      const dx = Math.abs(cx - (near.left + near.right) / 2);
      if (dx > 3) problems.push({ kind: "trilho desalinhado", detail: `${Math.round(dx)}px do marcador`, boxes: [box(link)] });
    }
  }

  // 9. A collapsed preview hides its tail from the keyboard and screen readers too (inert).
  for (const prev of document.querySelectorAll("[data-qa-preview]")) {
    if (!visible(prev)) continue;
    const pr = prev.getBoundingClientRect();
    for (const f of prev.querySelectorAll("a, button, summary, input, [tabindex]")) {
      const fr = f.getBoundingClientRect();
      if (fr.top >= pr.bottom - 1 && fr.height > 0 && !f.closest("[inert]")) {
        problems.push({ kind: "focável escondido na prévia", detail: label(f), boxes: [box(prev)] });
        break;
      }
    }
  }

  // 5. Small touch targets (warning only).
  const warnings = [];
  if (isPhone) {
    for (const el of document.querySelectorAll("button, summary, [role=button], input[type=checkbox], input[type=radio]")) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.height < 32 || r.width < 32) warnings.push(`${label(el)} ${Math.round(r.width)}×${Math.round(r.height)}px`);
    }
  }
  return { problems, warnings };
}

async function drawAndShoot(page, problems, file) {
  await page.evaluate((list) => {
    for (const p of list)
      for (const b of p.boxes ?? []) {
        const d = document.createElement("div");
        Object.assign(d.style, { position: "absolute", left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px`, outline: "3px solid #e11d48", background: "rgb(225 29 72 / 0.12)", zIndex: 99999, pointerEvents: "none" });
        document.body.appendChild(d);
      }
  }, problems);
  await page.screenshot({ path: file, fullPage: true });
}

const ENGINES = { webkit, chromium, firefox };
/**
 * A terminal opened from VS Code installed as a snap leaks the snap's libraries (GTK/GIO paths, an old
 * libpthread): WebKit's network process then crashes ("WebKit encountered an internal error"). Launch the
 * browsers with those variables removed.
 */
const cleanEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(SNAP|GTK_|GDK_|GIO_|LOCPATH|GSETTINGS_SCHEMA_DIR|LD_LIBRARY_PATH|LD_PRELOAD)/.test(k)));
if (process.env.XDG_DATA_DIRS_VSCODE_SNAP_ORIG) cleanEnv.XDG_DATA_DIRS = process.env.XDG_DATA_DIRS_VSCODE_SNAP_ORIG;
const results = [];
let skippedWebkit = false;

async function runDevice(entry) {
  let engine = entry.engine;
  let browser;
  try {
    browser = await ENGINES[engine].launch({ env: cleanEnv });
  } catch (e) {
    if (engine !== "webkit") throw e;
    // WebKit missing system libraries: still check the iPhone sizes on Chromium, and say so.
    skippedWebkit = true;
    engine = "chromium";
    browser = await chromium.launch({ env: cleanEnv });
  }
  const { defaultBrowserType: _ignored, ...options } = entry.device;
  if (engine === "firefox") delete options.isMobile;
  const context = await browser.newContext({ ...options, reducedMotion: "reduce" });
  // The first-visit tour of the itinerary (07/12/2026) would cover the screens being measured: mark it as seen.
  // The device is also internal (18/12/2026): hundreds of QA itineraries were landing in the local D1 metrics.
  await context.addInitScript(() => {
    try {
      localStorage.setItem("planejai:tour-roteiro", "1");
      localStorage.setItem("planejai:dica-personalizar", "1"); // the owl's tip covers the bottom of the itinerary
      localStorage.setItem("planejai:interno", "1");
    } catch {}
  });
  const isPhone = (options.viewport?.width ?? 1280) < 600;
  for (const screen of SCREENS) {
    if (ONLY && !screen.name.includes(ONLY)) continue;
    const page = await context.newPage();
    const tag = `${screen.name} · ${entry.name} (${engine})`;
    try {
      if (screen.dark)
        await page.addInitScript(() => {
          try {
            localStorage.setItem("planejai-theme", "dark");
          } catch {}
        });
      if (screen.broken)
        await page.addInitScript(() => {
          Intl.NumberFormat = function () {
            throw new TypeError("qa: quebra forçada");
          };
        });
      if (screen.saved)
        // Something saved on the device: "Minhas viagens" joins the top bar (07/12/2026, the "Montar roteiro" button was
        // cut off on an iPhone only in that state, which an empty storage never showed).
        await page.addInitScript(() => {
          const now = new Date().toISOString();
          const trip = { id: "qa", name: "Floripa", query: "destino=florianopolis&dias=4", destino: "florianopolis", dias: 4, mes: 1, inicio: null, people: 2, createdAt: now, updatedAt: now };
          localStorage.setItem("planejai:viagens:v1", JSON.stringify([trip]));
        });
      await page.goto(`${BASE}${screen.path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
      if (screen.ready) await page.waitForSelector(screen.ready, { timeout: screen.timeout ?? 15000 });
      // "Minhas viagens" only shows after hydration reads the storage: measure once it is there.
      if (screen.saved) await page.waitForSelector('a[href$="/viagens"]', { timeout: 20000 });
      await page.waitForTimeout(600);
      if (screen.act) {
        await screen.act(page);
        await page.waitForTimeout(500);
      }
      const { problems, warnings } = await page.evaluate(inspect, isPhone);
      if (screen.path === "/" || screen.path === "/es") problems.push(...(await heroButtonHidden(page, isPhone)));
      let shot = null;
      if (problems.length) {
        shot = `${screen.name}--${entry.name.replace(/\s+/g, "-")}-${engine}.png`;
        await drawAndShoot(page, problems, join(OUT, shot));
      }
      results.push({ tag, problems, warnings, shot });
      process.stdout.write(problems.length ? "✗" : "·");
    } catch (e) {
      results.push({ tag, problems: [{ kind: "erro", detail: String(e.message).split("\n")[0] }], warnings: [], shot: null });
      process.stdout.write("E");
    } finally {
      await page.close();
    }
  }
  await browser.close();
}

// Three devices at a time: fast enough, and the dev server keeps up.
const queue = MATRIX.filter((d) => !DEVICE || d.name.includes(DEVICE));
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (queue.length) await runDevice(queue.shift());
  }),
);

const failed = results.filter((r) => r.problems.length);
const lines = [`# Layout: ${results.length} telas × aparelhos, ${failed.length} com problema`, "", `Base: ${BASE}`, ""];
if (skippedWebkit) lines.push("> **WebKit não abriu** (faltam bibliotecas do sistema: `sudo apt-get install -y libevent-2.1-7t64 libavif16`). Os tamanhos de iPhone e iPad rodaram no Chromium.", "");
for (const r of failed) {
  lines.push(`## ✗ ${r.tag}`, ...r.problems.slice(0, 15).map((p) => `- **${p.kind}**: ${p.detail}`), r.shot ? `- print: ${r.shot}` : "", "");
}
const warned = results.filter((r) => r.warnings.length);
if (warned.length) {
  lines.push("## Avisos (alvo de toque < 32 px)", "");
  for (const r of warned) lines.push(`- ${r.tag}: ${r.warnings.slice(0, 5).join("; ")}`);
}
writeFileSync(join(OUT, "report.md"), `${lines.join("\n")}\n`);
console.log(`\n${results.length - failed.length}/${results.length} sem problema · relatório em ${join(OUT, "report.md")}${skippedWebkit ? " · WebKit indisponível (rodou no Chromium)" : ""}`);
process.exit(failed.length ? 1 : 0);
