#!/usr/bin/env node
/**
 * Automatic walk through the app journey in headless Chrome (no test framework, no extra
 * dependency: the Chrome DevTools Protocol over the WebSocket that Node 22 ships).
 *
 * It does what used to be done by hand after every big change: free text → quiz → itinerary,
 * swap / free / move / add / ideas, save to "Minhas viagens", map on phone and desktop, a shared
 * "view only" link. Each step is checked (pass/fail) and photographed; the screenshots are what the
 * reviewers (ux-critic, product-critic) look at.
 *
 *   npm run qa:journey              # against http://localhost:3000 (npm run dev must be running)
 *   QA_URL=https://... npm run qa:journey
 *
 * Output: .cache/qa/<timestamp>/ with report.md, report.json and the PNGs. Exit code 1 on any failure.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = (process.env.QA_URL ?? "http://localhost:3000").replace(/\/$/, "");
const CHROME = process.env.QA_CHROME ?? "google-chrome";
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const OUT = join(".cache", "qa", stamp);
mkdirSync(OUT, { recursive: true });

const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function browser(width, height, port) {
  const chrome = spawn(CHROME, ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--no-first-run", `--remote-debugging-port=${port}`, `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
  let targets = null;
  for (let i = 0; i < 40 && !targets; i++) {
    await wait(250);
    targets = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null);
  }
  if (!targets) throw new Error(`Chrome não abriu (${CHROME}). Defina QA_CHROME.`);
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  let id = 0;
  const waiting = new Map();
  const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m.result ?? {});
      waiting.delete(m.id);
    }
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? "exceção");
  };
  await new Promise((r) => (ws.onopen = r));
  const send = (method, params = {}) => new Promise((res) => { waiting.set(++id, res); ws.send(JSON.stringify({ id, method, params })); });
  await send("Runtime.enable");
  const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
  const go = async (path, ms = 9000) => {
    await send("Page.navigate", { url: `${BASE}${path}` });
    await wait(ms);
  };
  const shot = async (name) => {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    if (data) writeFileSync(join(OUT, `${name}.png`), Buffer.from(data, "base64"));
    return `${name}.png`;
  };
  /** Polls a condition (the dev server can still be rendering): true as soon as it holds. */
  const until = async (expression, ms = 8000) => {
    for (let t = 0; t < ms; t += 250) {
      if (await ev(expression)) return true;
      await wait(250);
    }
    return false;
  };
  const close = () => {
    ws.close();
    chrome.kill();
  };
  return { ev, go, shot, close, errors, send, until };
}

/** One check: runs, records pass/fail with a detail and a screenshot. */
async function check(b, name, fn) {
  let ok = false;
  let detail = "";
  try {
    const r = await fn();
    ok = r === true || (typeof r === "object" && r?.ok === true);
    detail = typeof r === "object" ? (r.detail ?? "") : "";
  } catch (e) {
    detail = String(e?.message ?? e);
  }
  const file = await b.shot(name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50)).catch(() => "");
  if (b.errors.length) detail += ` | erros no console: ${b.errors.splice(0).join("; ")}`;
  results.push({ name, ok, detail, file });
  console.log(`${ok ? "✓" : "✗"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const click = (selectorOrText) =>
  `(() => { const el = [...document.querySelectorAll("button, a")].find((e) => e.textContent.trim().includes(${JSON.stringify(selectorOrText)})); if (!el) return false; el.click(); return true; })()`;
const setField = (selector, text) =>
  `(() => { const t = document.querySelector(${JSON.stringify(selector)}); if (!t) return false; const proto = t.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(t, ${JSON.stringify(text)}); t.dispatchEvent(new Event("input", { bubbles: true })); return true; })()`;

// From Curitiba: whoever lives in the destination sleeps at home, so there is no lodging to book (checked on its own).
const ITINERARY = "/roteiro?de=4106902&dias=4&destino=florianopolis";
const AT_HOME = "/roteiro?de=4205407&dias=4&destino=florianopolis";

// ---------------------------------------------------------------- Phone (390 px)
{
  const b = await browser(390, 860, 9361);
  await b.go("/");
  await check(b, "Home: campo Conte sua viagem", async () => ({ ok: await b.ev(`!!document.querySelector("textarea")`), detail: (await b.ev(`!!document.querySelector("button[aria-label='Falar em vez de digitar']")`)) ? "com microfone" : "sem microfone neste navegador" }));
  await b.ev(setField("textarea", "5 dias em Floripa em março, eu e minha namorada, saindo de Curitiba, até R$ 4 mil. Gostamos de praia tranquila e comida boa."));
  await wait(300);
  await b.ev(`document.querySelector("form button[type=submit]").click()`);
  // The understood card and the quiz load the origin index and the destination: wait for them, not a fixed time.
  await b.until(`location.search.includes("passo=1") && /Curitiba/.test(document.querySelector("[role=status] strong")?.parentElement?.innerText ?? "")`, 20000);
  await check(b, "Texto livre: cartão Entendi e formulário pulado", async () => {
    const card = await b.ev(`document.querySelector("[role=status] strong")?.parentElement?.innerText ?? ""`);
    const onQuiz = await b.ev(`location.search.includes("passo=1")`);
    return { ok: card.includes("Curitiba") && card.includes("5 dias") && onQuiz, detail: card.replace(/\n+/g, " | ").slice(0, 160) };
  });
  let questions = 0;
  for (let i = 0; i < 9; i++) {
    if (!(await b.ev(`location.pathname.endsWith("/planejar")`))) break;
    questions++;
    const at = await b.ev("location.pathname + location.search");
    const heading = await b.ev(`document.querySelector("h1")?.innerText ?? ""`);
    await b.ev(`(() => { const b = [...document.querySelectorAll("button")].find((x) => /Continuar|Tanto faz/.test(x.textContent)); b?.click(); })()`);
    // The next screen (or "Montando") can take a while to compile in dev: wait for the URL to change.
    await b.until(`location.pathname + location.search !== ${JSON.stringify(at)}`, 15000);
    // The question itself follows the address by a moment: a tap before that would count the same one twice.
    await b.until(`!location.pathname.endsWith("/planejar") || document.querySelector("h1")?.innerText !== ${JSON.stringify(heading)}`, 5000);
    await wait(400);
  }
  await wait(6000);
  await check(b, "Quiz só com o que faltou, até as sugestões", async () => ({ ok: questions <= 6 && (await b.ev(`/sugestoes|montando|roteiro/.test(location.pathname)`)), detail: `${questions} pergunta(s), parou em ${await b.ev("location.pathname")}` }));

  // 02/12: back home, the text is still in the field; sent empty, the form opens with nothing from the old text.
  await b.go("/");
  await b.until(`(document.querySelector("textarea")?.value ?? "").includes("Curitiba")`, 10000);
  await check(b, "Home: o texto de Conte sua viagem continua ao voltar", async () => ({ ok: (await b.ev(`document.querySelector("textarea").value`)).includes("Curitiba"), detail: (await b.ev(`document.querySelector("textarea").value`)).slice(0, 40) }));
  await b.ev(setField("textarea", ""));
  await wait(300);
  await b.ev(`document.querySelector("form button[type=submit]").click()`);
  await b.until(`location.pathname.endsWith("/planejar")`, 15000);
  await wait(1500);
  await check(b, "Envio vazio: formulário sem o Entendi do texto anterior", async () => {
    const card = await b.ev(`[...document.querySelectorAll("[role=status]")].some((x) => /Entendi assim/.test(x.textContent))`);
    return { ok: !card && !(await b.ev(`location.search.includes("de=4106902")`)), detail: `cartão ${card} · ${await b.ev("location.search")}` };
  });

  // 26/12: the essentials (where, from, who, when) come first; "Continuar" stays at hand from the optional part on, and a
  // child's age is asked, never presumed.
  await b.ev(`sessionStorage.removeItem("planejai:form-seen")`);
  await b.go("/planejar?destino=florianopolis&dias=4");
  await b.until(`!!document.querySelector("[aria-labelledby=quando]")`, 20000);
  await wait(1200);
  const barAt = `getComputedStyle(document.querySelector("form button[type=submit]").parentElement).position`;
  const extrasTitle = `[...document.querySelectorAll("form h2")].find((x) => /mais a sua cara/.test(x.textContent))`;
  await check(b, "Formulário: Continuar solto só depois do essencial", async () => {
    const before = await b.ev(barAt);
    await b.ev(`${extrasTitle}.scrollIntoView({ block: "center", behavior: "instant" })`);
    await b.until(`${barAt} === "sticky"`, 5000);
    const after = await b.ev(barAt);
    return { ok: before === "static" && after === "sticky", detail: `${before} → ${after}` };
  });
  await check(b, "Formulário: criança sem idade segura o Continuar e aponta o campo", async () => {
    await b.ev(`document.querySelector("[aria-labelledby=quem-vai] button[aria-label='Mais Crianças']").click()`);
    await b.until(`!!document.querySelector("#idade-0")`, 5000);
    const empty = await b.ev(`document.querySelector("#idade-0").value === ""`);
    await b.ev(`document.querySelector("form button[type=submit]").click()`);
    await wait(900);
    const held = await b.ev(`!location.search.includes("passo=1") && document.activeElement?.id === "idade-0" && document.querySelector("#falta-idade").textContent.length > 0`);
    return { ok: empty && held, detail: `vazio ${empty} · segurou ${held}` };
  });
  await check(b, "Formulário: com a idade escolhida, segue para as perguntas", async () => {
    await b.ev(`(() => { const x = document.querySelector("#idade-0"); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(x, "7"); x.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await wait(300);
    await b.ev(`document.querySelector("form button[type=submit]").click()`);
    await b.until(`location.search.includes("passo=1")`, 15000);
    return { ok: await b.ev(`new URLSearchParams(location.search).get("criancas") === "7"`), detail: await b.ev("location.search") };
  });
  // 02/01/2027: on a weak connection each question waited for the server (7 s on the tech lead's phone). Offline, the quiz
  // must go on up to the last question; and a question with one single way out (Urubici by bus: only a rented car) is skipped.
  for (const [city, query] of [["Florianópolis", "destino=florianopolis&dias=4"], ["Urubici de ônibus", "destino=urubici&dias=4&chegada=bus"]])
    await check(b, `Quiz sem rede: cada pergunta troca na hora (${city})`, async () => {
      await b.go(`/planejar?de=4106902&adultos=2&${query}&passo=1`, 1500);
      const title = `document.querySelector("h1")?.innerText ?? ""`;
      await b.until(`[...document.querySelectorAll("main button")].some((x) => /Continuar|Tanto faz/.test(x.textContent))`, 20000);
      await wait(1500);
      const single = `document.querySelectorAll("main [aria-pressed], main [role=radio]").length < 2`;
      const offline = (on) => b.send("Network.emulateNetworkConditions", { offline: on, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      const seen = [await b.ev(title)];
      let stuck = false;
      let alone = await b.ev(single);
      await offline(true);
      while (!stuck && seen.length < 8 && !/visitar/.test(seen.at(-1))) {
        // Twice: a second tap on the question already leaving must not add an entry to the history.
        await b.ev(`(() => { const x = [...document.querySelectorAll("main button")].find((y) => /Continuar|Tanto faz/.test(y.textContent)); x?.click(); setTimeout(() => x?.click(), 60); })()`);
        stuck = !(await b.until(`(${title}) !== ${JSON.stringify(seen.at(-1))}`, 3000));
        await wait(700);
        if (!stuck) seen.push(await b.ev(title));
        alone ||= await b.ev(single);
      }
      await b.ev("history.back()");
      const back = await b.until(`(${title}) === ${JSON.stringify(seen.at(-2))}`, 3000);
      await offline(false);
      const asksCar = seen.some((x) => /locomover/.test(x));
      return { ok: !stuck && !alone && back && seen.length >= 4 && asksCar === (city === "Florianópolis"), detail: `${seen.join(" > ")} · voltar ${back}` };
    });
  await b.go("/planejar/sugestoes?destino=florianopolis&de=4106902&dias=4&mes=1&adultos=2&criancas=5,9&categoria=conforto");
  await b.until(`!!document.querySelector("a[href*='#quem']")`, 20000);
  await check(b, "Sugestões: quem vai e Mudar, que volta ao cartão Quem vai", async () => {
    await b.ev(`document.querySelector("a[href*='#quem']").click()`);
    await b.until(`!!document.querySelector("#idade-1")`, 20000);
    // The glide to the card takes ~2 s after the screen transition: wait for it, not for a fixed time.
    await b.until(`document.querySelector("[aria-labelledby=quem-vai]").getBoundingClientRect().top < 200`, 8000);
    const top = await b.ev(`Math.round(document.querySelector("[aria-labelledby=quem-vai]").getBoundingClientRect().top)`);
    return { ok: top >= 0 && top < 300, detail: `cartão a ${top}px do topo` };
  });
  await b.go("/destinos/florianopolis");
  await check(b, "Cidade: Montar roteiro logo depois da introdução", async () => {
    const top = await b.ev(`(() => { const a = [...document.querySelectorAll("main a, article a")].find((x) => /^Montar roteiro em/.test(x.textContent.trim())); return a ? Math.round(a.getBoundingClientRect().top + scrollY) : -1; })()`);
    return { ok: top > 0 && top < 860 * 2, detail: `a ${top}px do topo` };
  });

  // 08/12: nothing about dates in the text: the "Entendi" never names a month and always offers the dates.
  await b.go("/");
  await b.ev(setField("textarea", "Vamos em 4 pessoas para Bombinhas"));
  await wait(300);
  await b.ev(`document.querySelector("form button[type=submit]").click()`);
  await b.until(`/Entendi assim/.test(document.body.innerText)`, 20000);
  await wait(800);
  await check(b, "Texto sem datas: Entendi oferece Informar as datas e abre as datas exatas", async () => {
    const text = await b.ev(`[...document.querySelectorAll("[role=status]")].find((x) => /Entendi assim/.test(x.textContent))?.innerText ?? ""`);
    await b.ev(click("Informar as datas"));
    const opened = await b.until(`location.hash === "#datas" && document.querySelectorAll("[aria-labelledby=quando] button[aria-haspopup=dialog]").length >= 1`, 8000);
    await b.shot("texto-sem-datas");
    return { ok: /não disse quando/.test(text) && !/Só o mês/.test(text) && opened, detail: text.split("\n").find((l) => /quando|mês/.test(l)) ?? "" };
  });

  // 01/12: "Já tenho passagem ou hospedagem" in the form: closed chip, opens the panel; times go in the URL.
  await b.go("/planejar?de=4106902&dias=4&destino=florianopolis");
  await b.until(`[...document.querySelectorAll("button")].some((x) => /Já tenho passagem/.test(x.textContent))`, 20000);
  await check(b, "Formulário: chip Já tenho reserva abre e leva voo e horários", async () => {
    await b.ev(click("Já tenho passagem"));
    await b.until(`[...document.querySelectorAll("button")].some((x) => /Avião/.test(x.textContent) && x.closest("section"))`);
    await b.ev(`[...document.querySelectorAll("section button")].find((x) => /Avião/.test(x.textContent)).click()`);
    await wait(200);
    const times = await b.ev(`document.querySelectorAll("section input[type=time]").length`);
    await b.ev(`document.querySelector("section input[placeholder*=hotel]").scrollIntoView({ block: "center" })`);
    return { ok: times === 2, detail: `${times} campos de horário` };
  });

  // "Me recomende" (13/12/2026): the city is picked once, at Montando, and the second option is one tap away.
  const REC = "destino=auto&de=4113700&dias=5&mes=6&orcamento=4000&categoria=economico&lugares=gastronomy,nature";
  await b.go(`/planejar/montando?${REC}`, 1000);
  await b.until(`location.pathname.endsWith("/sugestoes") && /Escolhi/.test(document.querySelector("main")?.innerText ?? "")`, 25000);
  await check(b, "Me recomende: cidade dentro do orçamento, fixa na URL", async () => {
    const text = await b.ev(`document.querySelector("main").innerText`);
    return { ok: text.includes("Escolhi Florianópolis") && (await b.ev(`new URLSearchParams(location.search).get("rec") === "1" && !location.search.includes("auto")`)), detail: text.slice(0, 120) };
  });
  await b.ev(`[...document.querySelectorAll("main a")].find((a) => a.textContent.startsWith("Prefere"))?.click()`);
  await b.until(`location.search.includes("destino=urubici") && document.querySelectorAll("a[href*='/roteiro?']").length >= 3`, 20000);
  await check(b, "Me recomende: a 2ª opção troca de cidade sem quebrar a tela", async () => ({
    ok: await b.ev(`location.search.includes("destino=urubici") && document.querySelectorAll("a[href*='/roteiro?']").length >= 3`),
  }));
  await b.ev(`[...document.querySelectorAll("main a")].find((a) => a.textContent.startsWith("Voltar para Florianópolis"))?.click()`);
  await check(b, "Me recomende: volta para a cidade escolhida", async () => ({ ok: await b.until(`location.search.includes("rec=1") && document.querySelector("main")?.innerText.includes("Escolhi Florianópolis")`, 20000) }));

  // Form on the phone: no side column; the strip appears only after a tap, closed, and opens the slide.
  await b.go("/planejar");
  await b.ev(`[...document.querySelectorAll("[class*=destOption]")][1]?.click()`);
  await check(b, "Formulário (celular): faixa do destino recolhida, abre o slide no toque", async () => {
    const strip = await b.until(`!!document.querySelector("button[class*=destStrip][aria-expanded=false]")`);
    const aside = await b.ev(`!!document.querySelector("[class*=formAside]")`);
    await b.ev(`document.querySelector("button[class*=destStrip]")?.click()`);
    const opened = await b.until(`!!document.querySelector("[class*=destStripBody]:not([hidden]) [class*=destSlide]")`);
    await b.shot("formulario-celular-faixa");
    return { ok: strip && !aside && opened, detail: `faixa ${strip}, lateral ${aside}, slide ${opened}` };
  });

  // "Quando você pode ir?" (07/12/2026): month window + "Só em feriadão" gives long-weekend suggestions as radio cards.
  // 10/12/2026: nothing said about dates → departure and return first; the months are one tap away.
  await check(b, "Quando sem datas na URL abre ida e volta primeiro", async () => {
    const card = `document.querySelector("[aria-labelledby=quando]")`;
    await b.until(`!!${card}`);
    // The calendar (12/12/2026) took the place of the two date inputs.
    const inputs = await b.ev(`${card}.querySelectorAll("button[aria-haspopup=dialog]").length`);
    const summary = await b.ev(`${card}.querySelector("[class*=whenSummary]")?.innerText ?? ""`);
    await b.ev(`${card}.scrollIntoView({ block: "start" })`);
    await b.shot("formulario-quando-datas");
    return { ok: inputs >= 1 && /ida e a volta/.test(summary), detail: `${inputs} campos · ${summary.replace(/\n/g, " ")}` };
  });

  await check(b, "Quando: janela de meses e Só em feriadão sugere feriadões", async () => {
    const card = `document.querySelector("[aria-labelledby=quando]")`;
    await b.until(`!!${card}`);
    await b.ev(`[...${card}.querySelectorAll("button")].find((x) => x.textContent.trim() === "Escolher datas flexíveis")?.click()`);
    await b.until(`[...${card}.querySelectorAll("button")].some((x) => x.textContent.trim() === "Só em feriadão")`);
    await b.ev(`[...${card}.querySelectorAll("button")].find((x) => x.textContent.trim() === "Só em feriadão")?.click()`);
    // The month that comes selected may have no long weekend left (January, 02/01/2027): a whole semester always has one.
    await b.ev(`[...${card}.querySelectorAll("button")].find((x) => x.textContent.trim() === "1º semestre")?.click()`);
    const cards = await b.until(`${card}.querySelectorAll("[role=radiogroup] [role=radio]").length > 0`);
    const checked = await b.until(`!!${card}.querySelector("[role=radio][aria-checked=true]")`);
    await b.ev(`${card}.scrollIntoView({ block: "start" })`);
    await b.shot("formulario-quando-feriadao");
    return { ok: cards && checked, detail: await b.ev(`[...${card}.querySelectorAll("[role=radio]")].map((x) => x.innerText.split("\\n")[0]).join(" | ")`) };
  });

  // Interview text (07/12/2026): semester, long weekend, pregnant, "a city in SC" → recommend; what we cannot use is said.
  await b.go("/");
  await b.ev(setField("textarea", "Ano que vem, quero ir pra uma cidade de sc que tenha as melhores praias. planejo ir com minha namorada gravida no primeiro semestre do ano que vem. precisa ser em feriado prolongado e de preferencia dias ensolarados."));
  await wait(300);
  await b.ev(`document.querySelector("form button[type=submit]").click()`);
  await b.until(`/Gestante/.test(document.querySelector("[role=status]")?.innerText ?? "")`, 20000);
  await check(b, "Texto da entrevista: Gestante, feriadão, menos chuva e o que não deu para usar", async () => {
    const card = await b.ev(`document.querySelector("[role=status]")?.innerText ?? ""`);
    return { ok: /Gestante/.test(card) && /feriad/i.test(card) && /chuva/i.test(card) && /Não consegui usar/.test(card), detail: card.replace(/\n+/g, " | ").slice(0, 220) };
  });

  // "Não quero perder": search in the form, pick a place and a neighborhood; they become chips and go in the URL.
  await b.go("/planejar?destino=florianopolis");
  const must = "[aria-labelledby=nao-perder] input[role=combobox]";
  // Closed by default (one line under "Para onde?"): the tap opens the search.
  await b.until(`!!document.querySelector("button[aria-controls=nao-perder-corpo]")`);
  await b.ev(`document.querySelector("button[aria-controls=nao-perder-corpo]")?.click()`);
  await b.until(`document.querySelector(${JSON.stringify(must)}) !== null`);
  await wait(2500);
  for (const q of ["ponte hercilio", "jurere"]) {
    await b.ev(setField(must, q));
    await b.until(`document.querySelectorAll("[aria-labelledby=nao-perder] [role=option]").length > 0`);
    await b.ev(`[...document.querySelectorAll("[aria-labelledby=nao-perder] [role=option]")].find((o) => ${q === "jurere" ? `/Passeio/.test(o.textContent)` : "true"})?.click()`);
    await wait(400);
  }
  await check(b, "Não quero perder: busca no formulário vira chips", async () => {
    const chips = await b.ev(`[...document.querySelectorAll("[class*=mustChips] li span")].map((x) => x.textContent).join(" | ")`);
    await b.shot("formulario-nao-quero-perder");
    return { ok: /Hercílio/.test(chips) && /Jurerê/.test(chips), detail: chips };
  });
  await b.go(`${ITINERARY}&quero=bairro-jurere,ponte-hercilio-luz`);
  // First itinerary on this device: the short spotlight tour (Trocar, Personalizar, Baixar PDF; 27/12/2026) opens by
  // itself; "Pular" closes it and it does not come back. "Ajuda" opens the whole one, whose "Trocar ou editar" opens the menu.
  const card = `document.querySelector("[class*=tourCard]")`;
  const next = `[...${card}.querySelectorAll("button")].pop().click()`;
  let tourShift = null;
  const press = (label) => b.ev(`[...${card}.querySelectorAll("button")].find((x) => x.textContent.trim() === "${label}")?.click()`);
  // The light is around the element and the balloon does not cover it.
  const litOver = (find) => b.ev(`(() => { const h = document.querySelector("[class*=tourHole]").getBoundingClientRect(); const t = (${find})?.getBoundingClientRect(); const c = document.querySelector("[class*=tourBubble]").getBoundingClientRect(); if (!t) return false; const around = h.left <= t.left && h.right >= t.right && h.top <= t.top && h.bottom >= Math.min(t.bottom, innerHeight - 4); const covered = c.left < t.right && c.right > t.left && c.top < t.bottom && c.bottom > t.top; return around && !covered; })()`);
  // The lit "Baixar PDF" takes the tap (the page's other parts do not).
  const pdfTaps = () => b.ev(`(() => { const r = document.querySelector('[data-tour="pdf"]').getBoundingClientRect(); return !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('[data-tour="pdf"]'); })()`);
  const isFinal = `/Passo (\\d) de \\1/.test(${card}.innerText) && !!document.querySelector("[class*=tourHole][data-final]")`;
  await check(b, "Tour da 1ª visita: 3 passos (Trocar, Personalizar, Baixar PDF), luz em cada um, Pular fecha e volta ao topo", async () => {
    const opened = await b.until(`/Passo 1 de 3/.test(${card}?.innerText ?? "")`, 20000);
    await wait(1200);
    await b.shot("roteiro-tour-1");
    const swap = await litOver(`[...document.querySelectorAll('[data-tour="swap"]')].find((x) => x.offsetWidth)`);
    await b.ev(next);
    await wait(1400);
    await b.shot("roteiro-tour-2");
    const personalize = await litOver(`document.getElementById("personalizar-botao")`);
    await b.ev(next);
    await wait(1400);
    await b.shot("roteiro-tour-pdf");
    const pdf = (await litOver(`document.querySelector('[data-tour="pdf"]')`)) && (await pdfTaps());
    const final = await b.ev(isFinal);
    await press("Voltar");
    await wait(600);
    await press("Pular");
    const closed = await b.until(`!document.querySelector("[class*=tourCard]")`);
    const top = await b.until(`window.scrollY < 4`, 3000);
    const seen = await b.ev(`localStorage.getItem("planejai:tour-roteiro") === "1"`);
    return { ok: opened && swap && personalize && pdf && final && closed && top && seen, detail: JSON.stringify({ opened, swap, personalize, pdf, final, closed, top, seen }) };
  });
  await check(b, "Tour pelo Ajuda: completo (6 passos no celular, 7 no desktop), menu aberto em Trocar ou editar, fim em Hora de reservar", async () => {
    await b.ev(`[...document.querySelectorAll("button")].find((x) => /^Ajuda$/.test(x.textContent.trim()))?.click()`);
    const opened = await b.until(`/Passo 1 de [67]/.test(${card}?.innerText ?? "")`);
    await wait(1200);
    for (let i = 0; i < 7 && !(await b.ev(`/Trocar ou editar/.test(${card}.innerText)`)); i++) {
      await b.ev(next);
      await wait(1400);
    }
    const menu = await b.until(`/Trocar ou editar/.test(${card}.innerText) && !!document.querySelector("[data-tour-menu][open]")`);
    await b.shot("roteiro-tour-menu");
    await b.ev(next);
    await wait(1400);
    const pdf = (await litOver(`document.querySelector('[data-tour="pdf"]')`)) && (await pdfTaps());
    await b.ev(next);
    const final = await b.until(isFinal);
    await wait(1200);
    await b.shot("roteiro-tour-reservar");
    // 13/12: the light and the balloon move by transform; by top/left each step was a layout shift (CLS 1.37).
    tourShift = await b.ev(`new Promise((done) => { let sum = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput && e.sources.some((x) => /tour/.test(x.node?.className ?? ""))) sum += e.value; }).observe({ type: "layout-shift", buffered: true }); setTimeout(() => done(sum), 300); })`);
    await press("Voltar");
    await wait(600);
    await press("Pular");
    const closed = await b.until(`!document.querySelector("[class*=tourCard]") && !document.querySelector("[data-tour-menu][open]")`);
    const top = await b.until(`window.scrollY < 4`, 3000);
    return { ok: opened && menu && pdf && final && closed && top, detail: JSON.stringify({ opened, menu, pdf, final, closed, top }) };
  });
  await check(b, "Tour do roteiro: luz e balão andam sem salto de layout", async () => ({ ok: typeof tourShift === "number" && tourShift <= 0.1, detail: `CLS do tour ${tourShift?.toFixed?.(3)}` }));
  await check(b, "Dica do Personalizar: quem pulou o tour a vê depois do dia 1, uma vez, e ela abre o cartão", async () => {
    const tip = `document.querySelector("[class*=tuneTip]")`;
    const before = await b.ev(`!${tip} && localStorage.getItem("planejai:dica-personalizar") === null`);
    await b.ev(`(() => { const d = document.getElementById("dia-1").getBoundingClientRect(); window.scrollTo({ top: scrollY + d.bottom - 100, behavior: "instant" }); })()`);
    const shown = await b.until(`!!${tip}`, 5000);
    await wait(500);
    await b.shot("roteiro-dica-personalizar");
    await b.ev(`${tip}?.querySelector("button")?.click()`);
    const opened = await b.until(`!${tip} && document.querySelector("#personalizar-botao")?.getAttribute("aria-expanded") === "true"`, 5000);
    await b.until(`!/ToBack/.test(document.querySelector("[class*=flipInner]").className)`, 5000);
    await wait(600);
    await b.ev(`document.querySelector("#personalizar-botao")?.click()`);
    await b.until(`document.querySelector("#personalizar-botao")?.getAttribute("aria-expanded") === "false"`, 5000);
    await wait(800);
    await b.ev(`(() => { const d = document.getElementById("dia-1").getBoundingClientRect(); window.scrollTo({ top: scrollY + d.bottom - 100, behavior: "instant" }); })()`);
    await wait(800);
    const once = await b.ev(`!${tip}`);
    await b.ev(`window.scrollTo({ top: 0, behavior: "instant" })`);
    return { ok: before && shown && opened && once, detail: JSON.stringify({ before, shown, opened, once }) };
  });
  await check(b, "Não quero perder: o roteiro traz os pedidos com o selo", async () => {
    await b.until(`document.querySelectorAll("[class*=requestedBadge]").length >= 2`);
    const names = await b.ev(`[...document.querySelectorAll("[class*=requestedBadge]")].map((x) => x.closest("[class*=stopBody]")?.querySelector("[class*=stopName]")?.textContent).join(" | ")`);
    return { ok: /Hercílio/.test(names) && /Passeio por Jurerê/.test(names), detail: names };
  });
  await check(b, "Não quero perder: trocar um pedido pede confirmação", async () => {
    // Days 2+ start folded and inert on phones: open them, as the traveler would.
    await b.ev(`[...document.querySelectorAll("section[id^=dia-] button")].filter((x) => /Ver dia completo/.test(x.textContent)).forEach((x) => x.click())`);
    await wait(500);
    // A request with nothing to swap (a single option) shows a note instead: tap one that opens the confirmation.
    await b.ev(`[...document.querySelectorAll("[class*=requestedBadge]")].map((x) => x.closest("[class*=stopBody]")?.querySelector("button[aria-controls^=confirmar-]")).find(Boolean)?.click()`);
    const asked = (await b.until(`!!document.querySelector("[class*=confirmSwap]")`)) && (await b.until(`document.activeElement?.textContent === "Manter"`));
    await b.ev(`document.querySelector("[class*=confirmSwap]")?.scrollIntoView({ block: "center" })`);
    await b.shot("roteiro-pedido-confirmar-troca");
    return { ok: asked, detail: await b.ev(`document.querySelector("[class*=confirmSwap]")?.textContent ?? ""`) };
  });

  await b.go(ITINERARY);
  const day2 = `document.querySelectorAll("section[id^=dia-]")[1]`;
  const names = () => b.ev(`[...${day2}.querySelectorAll("[class*=stopName]")].map((e) => e.textContent).join(" | ")`);
  await b.until(`document.querySelectorAll("section[id^=dia-]").length === 4`, 30000);
  await check(b, "Roteiro carregou (dias e paradas)", async () => ({ ok: (await b.ev(`document.querySelectorAll("section[id^=dia-]").length`)) === 4, detail: await names() }));
  // Phones (07/12/2026): days 2+ start as a preview; "Dia 3" in the day bar opens the day before the jump.
  await check(b, "Celular: dias 2+ recolhidos com prévia, Dia 3 na barra abre o dia", async () => {
    // The preview (09/12/2026): the first stop shows faded, its controls are inert, "Ver dia completo" opens it.
    const previews = await b.ev(`[...document.querySelectorAll("section[id^=dia-] [class*=dayPreview]")].filter((x) => /Ver dia completo/.test(x.textContent) && x.closest("section").querySelector("[class*=timeline][inert] [id^=parada-]")).length`);
    await b.ev(`document.querySelector("a[href='#dia-3']")?.click()`);
    const opened = await b.until(`!document.querySelector("#dia-3")?.className.includes("dayCollapsed")`);
    await wait(800);
    await b.shot("roteiro-dia-3-aberto");
    return { ok: previews >= 2 && opened, detail: `${previews} prévias` };
  });
  await check(b, "Celular: \"Ver dia completo\" abre o Dia 2 e tira o inert", async () => {
    await b.ev(`document.querySelector("#dia-2 [class*=dayPreview]")?.click()`);
    const opened = await b.until(`!document.querySelector("#dia-2")?.className.includes("dayCollapsed") && !document.querySelector("#dia-2 [inert]")`);
    return { ok: opened, detail: opened ? "aberto" : "continua recolhido" };
  });
  // Since 28/12/2026 both sections are open on phones too: only the weather and the split stay behind a tap.
  await check(b, "Celular: Resumo e Orçamento já abertos", async () => ({
    ok: (await b.ev(`["resumo", "orcamento"].every((id) => { const e = document.getElementById(id); return e && e.offsetHeight > 100 && !e.className.includes("Collapsed") && !e.querySelector("[class*=sectionPeek][aria-expanded=false]"); })`)) === true,
  }));
  const beforeSwap = await names();
  await b.until(`!!${day2}?.querySelector("a[title^=Trocar]")`, 15000);
  await b.ev(`${day2}.querySelector("a[title^=Trocar]").click()`);
  await b.until(`/Troquei/.test(document.querySelector("[class*=swapNote]")?.textContent ?? "")`);
  await check(b, "Trocar: muda só a parada e avisa", async () => {
    const note = await b.ev(`document.querySelector("[class*=swapNote]")?.textContent ?? ""`);
    return { ok: (await names()) !== beforeSwap && /Troquei/.test(note), detail: note };
  });
  // The stop menu (06/12/2026) is a <dialog>: its content exists only while it is open.
  const openMenu = async (n = 0) => {
    await b.ev(`(() => { const btns = [...${day2}.querySelectorAll("button[aria-haspopup=dialog]")]; btns[${n}]?.click(); })()`);
    await b.until(`!!document.querySelector("dialog[open]")`);
  };
  await openMenu();
  await b.ev(`(() => { const a = [...document.querySelectorAll("dialog[open] a")].find((x) => x.textContent.trim() === "Deixar horário livre"); a?.click(); })()`);
  await b.until(`${day2}.querySelectorAll("[class*=freeSlot]").length > 0`);
  await check(b, "Deixar horário livre: vira Tempo livre", async () => ({ ok: (await b.ev(`${day2}.querySelectorAll("[class*=freeSlot]").length`)) > 0, detail: await b.ev(`document.querySelector("[class*=swapNote]")?.textContent ?? ""`) }));
  await openMenu();
  await b.ev(`[...document.querySelectorAll("dialog[open] button")].find((x) => x.textContent.includes("Mover"))?.click()`);
  await b.until(`!!document.querySelector("dialog[open] [data-panel] [role=group] a")`);
  await b.ev(`document.querySelector("dialog[open] [data-panel] [role=group] a")?.click()`);
  await b.until(`/foi para o dia/.test(document.querySelector("[class*=swapNote]")?.textContent ?? "")`);
  await check(b, "Mover para outro dia", async () => {
    const note = await b.ev(`document.querySelector("[class*=swapNote]")?.textContent ?? ""`);
    return { ok: /foi para o dia/.test(note), detail: note };
  });
  await openMenu();
  await b.ev(`[...document.querySelectorAll("dialog[open] button")].find((x) => x.textContent.includes("Avisar um problema"))?.click()`);
  await b.until(`!!document.querySelector("dialog[open] input[type=radio]")`);
  await b.ev(`(() => { document.querySelector("dialog[open] input[value=closed]")?.click(); document.querySelector("dialog[open] button[type=submit]")?.click(); })()`);
  await b.until(`/Obrigado/.test(document.querySelector("dialog[open] [role=status]")?.textContent ?? "")`);
  await check(b, "Avisar um problema: motivo, envio e agradecimento", async () => ({
    ok: /Obrigado/.test(await b.ev(`document.querySelector("dialog[open] [role=status]")?.textContent ?? ""`)),
    detail: await b.ev(`document.querySelector("dialog[open] [role=status]")?.textContent ?? ""`),
  }));
  await b.shot("menu-avisar");
  await b.ev(`document.querySelector("dialog[open] button[aria-label=Fechar]")?.click()`);
  // The report dialog must be gone before the menu opens again, or the click lands on the old one (flaky, 07/12/2026).
  await b.until(`!document.querySelector("dialog[open]")`);
  for (let tries = 0; tries < 3 && !(await b.ev(`document.querySelectorAll("#ideias li").length > 0`)); tries++) {
    await openMenu();
    await b.ev(`(() => { const a = [...document.querySelectorAll("dialog[open] a")].find((x) => x.textContent.includes("Guardar nas ideias")); a?.click(); })()`);
    await b.until(`document.querySelectorAll("#ideias li").length > 0`);
  }
  await check(b, "Guardar nas ideias", async () => ({ ok: (await b.ev(`document.querySelectorAll("#ideias li").length`)) > 0, detail: await b.ev(`document.querySelector("#ideias li strong")?.textContent ?? ""`) }));
  await b.ev(`(() => { const b2 = [...${day2}.querySelectorAll("button")].find((x) => x.textContent.includes("Adicionar um lugar")); b2?.click(); })()`);
  await wait(300);
  await b.ev(setField(`[class*=addSearch] input[role=combobox]`, "joaquina"));
  await wait(400);
  await check(b, "Adicionar: busca no catálogo", async () => ({ ok: (await b.ev(`document.querySelectorAll("[class*=addResults] [role=option]").length`)) > 0, detail: await b.ev(`document.querySelector("[class*=addResults] [role=option]")?.textContent ?? ""`) }));
  // A restaurant only Overture has (OSM does not): the search must find it, with its source.
  // Only a place still search-only (not promoted by the Foursquare confirmation since 04/12/2026).
  const searchOnly = readFileSync("src/prototype/runtime/florianopolis-busca.json", "utf8");
  const extra = JSON.parse(readFileSync("data/floripa/overture.json", "utf8")).places.find((p) => p.kind === "restaurant" && p.locality === "Florianópolis" && /^[A-Za-zÀ-ú ]{10,30}$/.test(p.name) && searchOnly.includes(`"${p.id}"`));
  await b.ev(setField(`[class*=addSearch] input[role=combobox]`, extra.name));
  await check(b, "Adicionar: acha lugar que só o Overture tem", async () => ({
    ok: await b.until(`[...document.querySelectorAll("[class*=addResults] [role=option]")].some((li) => li.textContent.includes(${JSON.stringify(extra.name)}) && li.textContent.includes("Overture"))`),
    detail: extra.name,
  }));
  await b.ev(setField(`[class*=addSearch] input[role=combobox]`, "pai"));
  await wait(400);
  await b.ev(`document.querySelector("[class*=addPlace]")?.scrollIntoView({ block: "start" })`);
  await b.shot("roteiro-adicionar-busca");
  await b.ev(setField(`[class*=addSearch] input[role=combobox]`, "joaquina"));
  await wait(400);
  await b.ev(`document.querySelector("[class*=addResults] [role=option]")?.click()`);
  await check(b, "Adicionar: escolher o lugar pergunta quando", async () => ({
    ok: await b.until(`document.querySelectorAll("[class*=addWhenBtn]").length >= 2`),
    detail: await b.ev(`[...document.querySelectorAll("[class*=addWhenBtn] strong")].map((x) => x.textContent).join(" | ")`),
  }));
  await b.ev(`document.querySelector("[class*=addPlace]")?.scrollIntoView({ block: "center" })`);
  await b.shot("roteiro-adicionar-quando");
  await b.ev(`document.querySelector("[class*=addWhenBtn]")?.click()`);
  await wait(1200);
  await b.ev(`document.querySelector("[class*=tripAside]")?.scrollIntoView()`);
  await b.ev(click("Salvar em Minhas viagens"));
  await check(b, "Salvar em Minhas viagens", async () => ({ ok: (await b.until(`!!document.querySelector("[class*=savedBadge]") && location.search.includes("salva=")`)) }));
  await b.ev(`[...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Mapa")?.click()`);
  await wait(500);
  await b.ev(`document.querySelector("[class*=tripMapWrap]")?.scrollIntoView({ block: "end" })`);
  await wait(7000);
  await check(b, "Mapa no celular: pins e chips de dia", async () => ({
    ok: (await b.ev(`document.querySelectorAll("[class*=tripPin]").length`)) > 3 && (await b.ev(`!!document.querySelector("[class*=tripMap] canvas")`)),
    detail: `${await b.ev(`document.querySelectorAll("[class*=tripPin]").length`)} pins, ${await b.ev(`document.querySelectorAll("[class*=tripMapChips] button").length`)} chips`,
  }));
  await b.ev(`[...document.querySelectorAll("[class*=tripMapChips] button")].find((x) => x.textContent.includes("Dia 2"))?.click()`);
  await wait(3000);
  await check(b, "Mapa: chip Dia 2 destaca só o dia 2", async () => {
    const pressed = await b.ev(`[...document.querySelectorAll("[class*=tripMapChips] button")].find((x) => x.getAttribute("aria-pressed") === "true")?.textContent ?? ""`);
    const dim = await b.ev(`document.querySelectorAll("[class*=tripPinDim]").length`);
    return { ok: pressed.includes("Dia 2") && dim > 0, detail: `chip ativo "${pressed.trim()}", ${dim} pins apagados` };
  });
  await b.go("/viagens", 6000);
  await b.until(`document.querySelectorAll("[class*=tripList] li").length > 0`, 20000);
  await check(b, "Minhas viagens lista a viagem salva", async () => ({ ok: (await b.ev(`document.querySelectorAll("[class*=tripList] li").length`)) > 0 }));
  await b.go(`${ITINERARY}&ver=1`);
  await check(b, "Link só para ver: sem controles de edição", async () => ({
    ok: (await b.ev(`!document.querySelector("a[title^=Trocar]") && !![...document.querySelectorAll("a")].find((x) => x.textContent.includes("Editar uma cópia"))`)) === true,
  }));
  await b.go(AT_HOME);
  await check(b, "Quem mora no destino dorme em casa: sem hospedagem no orçamento e com saída para quem está hospedado", async () => {
    await b.ev(`document.querySelector("#resumo [class*=sectionPeek][aria-expanded=false]")?.click()`);
    await wait(400);
    const text = await b.ev(`document.body.textContent`);
    return { ok: text.includes("Dormindo em casa") && text.includes("Já está hospedado por aqui?") && text.includes("Prefere dormir fora?") };
  });
  // Reservar + Já tenho reserva, on a trip that flies (Campinas → Florianópolis).
  await b.go("/roteiro?de=3509502&dias=4&mes=3&destino=florianopolis&chegada=flight");
  await b.ev(`document.querySelector("[class*=offerRow]")?.closest("[class*=card]")?.scrollIntoView({ block: "center" })`);
  await wait(500);
  await check(b, "Reservar: hospedagem com busca preenchida e nada de link sem parceria (28/12/2026)", async () => {
    const labels = await b.ev(`[...document.querySelectorAll("[class*=offerBtn]")].map((a) => a.textContent.trim()).join(", ")`);
    const booking = await b.ev(`[...document.querySelectorAll("[class*=offerBtn]")].find((a) => a.textContent.includes("Booking"))?.href ?? ""`);
    return { ok: /Booking/.test(labels) && !/Google Voos|Skyscanner|ClickBus|Buser|Hostelworld|Civitatis/.test(labels) && booking.includes("checkin="), detail: labels };
  });
  // The Resumo starts closed on phones (07/12/2026): open it, as the traveler would, before "Informar".
  await b.ev(`document.querySelector("#resumo [class*=sectionPeek][aria-expanded=false]")?.click()`);
  await wait(300);
  // Exact text: "Informar horário" (hidden in each stop menu) comes first on the page.
  await b.ev(`[...document.querySelectorAll("button, a")].find((x) => x.textContent.trim() === "Informar" && x.offsetWidth)?.click()`);
  await wait(400);
  await b.ev(`document.querySelector("form details")?.setAttribute("open", "")`);
  await b.ev(setField("form details textarea", "Seu voo está confirmado!\nIda - 22/03/2027\nAD 4567 Campinas (VCP) → Florianópolis (FLN)\nPartida 10:15  Chegada 11:35\nVolta - 25/03/2027\nAD 4568 Florianópolis (FLN) → Campinas (VCP)\nPartida 18:40  Chegada 20:00"));
  await wait(200);
  await b.ev(click("Ler e-mail"));
  await wait(400);
  await b.ev(`document.querySelector("form details")?.scrollIntoView({ block: "start" })`);
  await check(b, "Já tenho reserva: lê o e-mail colado", async () => {
    const note = await b.ev(`document.querySelector("form [role=status]")?.textContent ?? ""`);
    return { ok: /11:35/.test(note) && /18:40/.test(note), detail: note };
  });
  await b.ev(click("Usar no roteiro"));
  await wait(800);
  await b.ev(`document.querySelector("[class*=bookedList]")?.closest("[class*=card]")?.scrollIntoView({ block: "center" })`);
  await check(b, "Já tenho reserva: o roteiro respeita os horários e o nº do voo não vai no link", async () => ({
    ok: await b.until(`location.search.includes("chega=11%3A35") && location.search.includes("parte=18%3A40") && !location.search.includes("4567") && !!document.querySelector("[class*=bookedList]") && /Salvo em Minhas viagens/.test(document.body.innerText)`),
    detail: await b.ev(`document.querySelector("[class*=bookedList]")?.innerText.replace(/\n+/g, " | ") ?? ""`),
  }));
  b.close();
}

// ---------------------------------------------------------------- Desktop (1440 px)
{
  const b = await browser(1440, 900, 9362);
  await b.go("/planejar");
  await check(b, "Formulário (desktop): prévia do destino na lateral", async () => {
    const ok = await b.until(`!!document.querySelector("[class*=formAside] [class*=destSlide]")`);
    const side = await b.ev(`(() => { const a = document.querySelector("[class*=formAside]")?.getBoundingClientRect(); const f = document.querySelector("form")?.getBoundingClientRect(); return a && f ? a.left >= f.right : false; })()`);
    await b.shot("formulario-desktop-lateral");
    return { ok: ok && side, detail: `fotos ${ok}, à direita do formulário ${side}` };
  });
  // The tour is checked on the phone; here it would cover the page (and a pin tapped during it only opens its popup).
  await b.ev(`localStorage.setItem("planejai:tour-roteiro", "1")`);
  await b.go(ITINERARY, 12000);
  // MapLibre loads its chunk and tiles after the list: wait for the pins instead of a fixed delay (06/12/2026).
  await b.until(`!!document.querySelector("[class*=tripMapSide] canvas") && document.querySelectorAll("[class*=tripPin]").length > 3`, 20000);
  await check(b, "Desktop: mapa fixo ao lado da lista", async () => ({ ok: (await b.ev(`!!document.querySelector("[class*=tripMapSide] canvas")`)) && (await b.ev(`document.querySelectorAll("[class*=tripPin]").length`)) > 3 }));
  await b.ev(`document.getElementById("dia-3").scrollIntoView()`);
  await b.until(`document.querySelectorAll("[class*=tripPinDim]").length > 0`, 8000);
  await check(b, "Desktop: o dia em tela fica em destaque no mapa", async () => ({ ok: (await b.ev(`document.querySelectorAll("[class*=tripPinDim]").length`)) > 0 }));
  // 02/12: list ↔ map. A stop clicked in the list opens its popup on the map; a pin clicked selects its stop.
  await b.ev(`(() => { const st = document.querySelector("#dia-2 [id^=parada-] [class*=stopName], #dia-2 [id^=parada-] h3"); st?.scrollIntoView({ block: "center" }); st?.click(); })()`);
  await b.until(`!!document.querySelector(".maplibregl-popup")`, 6000);
  await check(b, "Desktop: clicar na parada abre o popup dela no mapa", async () => {
    const popup = await b.ev(`document.querySelector(".maplibregl-popup")?.textContent ?? ""`);
    const selected = await b.ev(`document.querySelector("[class*=stopSelected]")?.id ?? ""`);
    return { ok: popup.length > 0 && selected.startsWith("parada-2-"), detail: `${selected} · "${popup.slice(0, 40)}"` };
  });
  await b.ev(`document.querySelectorAll("[class*=tripPin]:not([class*=tripPinHome])")[0]?.click()`);
  await wait(1200);
  await check(b, "Desktop: clicar no pin destaca a parada na lista", async () => {
    const selected = await b.ev(`document.querySelector("[class*=stopSelected]")?.id ?? ""`);
    return { ok: selected.startsWith("parada-1-"), detail: selected };
  });
  // 30/11: at 3 columns the sidebar is 320 px but the bar kept 360 px, and "Compartilhar" ran over the days.
  await check(b, "Desktop: PDF e Compartilhar ficam dentro da lateral", async () => {
    const [bar, aside] = await b.ev(`["[class*=bottomBar] [class*=actions]", "[class*=tripAside]"].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().right))`);
    return { ok: bar <= aside, detail: `ações até ${bar}px, lateral até ${aside}px` };
  });
  // 13/12: the note is a toast over the page: it never shrinks the left column (no scrollbar because of it).
  await check(b, "Desktop: aviso de edição vem por cima, sem mudar a lateral", async () => {
    const side = `document.querySelector("[class*=tripAside]").clientHeight`;
    const height = await b.ev(side);
    await b.ev(`document.querySelector("a[title^=Trocar]")?.click()`);
    // Wait for the note itself (a fixed delay flaked on a cold dev server), then for it to finish sliding in (it lasts 8 s).
    await b.until(`!!document.querySelector("[class*=swapNote]")?.textContent`);
    const onTop = await b.until(`(() => { const r = document.querySelector("[class*=swapToast]")?.getBoundingClientRect(); return !!r && r.left >= 0 && !!document.elementFromPoint(r.left + 20, r.top + 12)?.closest("[class*=swapToast]"); })()`, 5000);
    const after = await b.ev(side);
    return { ok: after === height && onTop, detail: `lateral ${height}px → ${after}px, aviso por cima ${onTop}` };
  });
  // 13/12: the booking card's hop went 1 px below its place and the left column flashed a scrollbar.
  await check(b, "Desktop: pulinho do cartão de reservas não cria rolagem na lateral", async () => {
    const extra = await b.ev(`new Promise((done) => { const a = document.querySelector("[class*=tripAside]"); a.style.maxHeight = "none"; let max = 0; dispatchEvent(new Event("planejai:book-shine")); const t0 = performance.now(); const f = () => { if (document.querySelector("[class*=bookShine]")) max = Math.max(max, a.scrollHeight - a.clientHeight, 0.001); performance.now() - t0 < 2400 ? requestAnimationFrame(f) : (a.style.maxHeight = "", done(max)); }; f(); })`);
    return { ok: extra > 0 && extra < 1, detail: extra ? `sobra ${Math.round(extra)}px` : "o cartão não animou" };
  });
  // 02/12: "Desfazer alterações" after a preference too (not only after swaps), back to the recommended trip.
  await b.go(ITINERARY, 12000);
  await b.until(`[...document.querySelectorAll("button")].some((x) => /Personalizar/.test(x.textContent))`, 15000);
  // 02/01/2027: a second tap while the card is still turning turned it right back to the days.
  await check(b, "Personalizar: toque duplo abre e fica aberto", async () => {
    const button = `document.querySelector("#personalizar-botao")`;
    const still = (open) => b.until(`${button}?.getAttribute("aria-expanded") === "${open}" && !/ToBack|ToFront/.test(document.querySelector("[class*=flipInner]").className)`, 8000);
    await b.ev(`${button}.click()`);
    await wait(120);
    await b.ev(`${button}.click()`);
    const opened = await still(true);
    await wait(900);
    const stays = await b.ev(`${button}.getAttribute("aria-expanded") === "true"`);
    await b.ev(`${button}.click()`);
    return { ok: opened && stays && (await still(false)), detail: `abriu ${opened} · ficou ${stays}` };
  });
  const before = await b.ev("location.search");
  await b.ev(`[...document.querySelectorAll("button")].find((x) => /Personalizar/.test(x.textContent))?.click()`);
  await wait(900);
  await b.ev(`(() => { const chips = [...document.querySelectorAll("#personalizar [aria-pressed=false]")]; chips[0]?.click(); })()`);
  // 08/12: Personalizar edits a draft; the itinerary is rebuilt only when the card turns back ("Ver roteiro").
  await b.until(`!/ToBack/.test(document.querySelector("[class*=flipInner]").className)`, 5000);
  await wait(600);
  const draftOnly = await b.ev(`location.search === ${JSON.stringify(before)}`);
  await b.ev(`document.querySelector("#personalizar-botao")?.click()`);
  await b.until(`location.search !== ${JSON.stringify(before)}`, 8000);
  await check(b, "Personalizar: tocar num chip não refaz o roteiro; Ver roteiro aplica", async () => ({ ok: draftOnly && (await b.ev(`location.search !== ${JSON.stringify(before)}`)), detail: `URL igual com o cartão aberto: ${draftOnly}` }));
  await wait(800);
  await check(b, "Desfazer aparece depois de mudar uma preferência e volta ao roteiro recomendado", async () => {
    // Wait for the link itself: the first rebuild redraws the desktop map, slow in headless Chrome (software WebGL).
    await b.until(`[...document.querySelectorAll("a")].some((x) => (x.textContent.trim() === "Desfazer alterações" || x.getAttribute("aria-label") === "Desfazer alterações"))`, 10000);
    const link = await b.ev(`[...document.querySelectorAll("a")].find((x) => (x.textContent.trim() === "Desfazer alterações" || x.getAttribute("aria-label") === "Desfazer alterações"))?.getAttribute("href") ?? ""`);
    return { ok: link.length > 0, detail: link.slice(0, 80) };
  });
  // 07/12: "Desfazer" asks first (interview); "Manter" keeps the edit.
  await check(b, "Desfazer pede confirmação e Manter não desfaz", async () => {
    const before = await b.ev("location.search");
    await b.ev(`[...document.querySelectorAll("a")].find((x) => (x.textContent.trim() === "Desfazer alterações" || x.getAttribute("aria-label") === "Desfazer alterações"))?.click()`);
    const asked = await b.until(`/Desfazer suas mudanças/.test(document.querySelector("dialog[open]")?.innerText ?? "")`);
    await b.shot("roteiro-desfazer-confirmar");
    await b.ev(`[...document.querySelectorAll("dialog[open] button")].find((x) => x.textContent.trim() === "Manter")?.click()`);
    const kept = (await b.until(`!document.querySelector("dialog[open]")`)) && (await b.ev("location.search")) === before;
    return { ok: asked && kept };
  });
  // 13/12: the browser's Back with Personalizar open is "Ver roteiro": stays here, with what was marked.
  await check(b, "Personalizar: voltar do navegador aplica e fica no roteiro", async () => {
    const open = `document.querySelector("#personalizar-botao")?.getAttribute("aria-expanded") === "true"`;
    const before = await b.ev("location.search");
    const depth = await b.ev("history.length");
    await b.ev(`document.querySelector("#personalizar-botao")?.click()`);
    await b.until(open);
    await wait(900);
    // 13/12: Resumo, Orçamento, checklist and rating leave with the days and come back with the new ones.
    const below = `document.querySelector("#resumo").checkVisibility() && document.querySelector("#orcamento").checkVisibility()`;
    const hidden = !(await b.ev(below));
    await b.ev(`document.querySelectorAll("#personalizar [aria-pressed=false]")[1]?.click()`);
    await wait(300);
    await b.ev("history.back()");
    const applied = await b.until(`location.pathname === "/roteiro" && location.search !== ${JSON.stringify(before)}`, 8000);
    const closed = await b.until(`!(${open})`);
    const marked = await b.ev("location.search");
    const back = await b.until(below);
    await wait(600);
    // Forward: never the trip from before the changes.
    await b.ev("history.forward()");
    await wait(1500);
    const kept = await b.until(`location.search === ${JSON.stringify(marked)} && !(${open})`, 8000);
    return { ok: applied && closed && kept && hidden && back, detail: JSON.stringify({ applied, closed, kept, hidden, back, entradas: (await b.ev("history.length")) - depth }) };
  });
  // 07/12: Personalizar has "Quanto gastar" with a live verdict.
  await check(b, "Personalizar: orçamento com veredito na hora", async () => {
    if (!(await b.ev(`!!document.querySelector("#personalizar-orcamento")`))) await b.ev(`[...document.querySelectorAll("button")].find((x) => /Personalizar/.test(x.textContent))?.click()`);
    await b.until(`!!document.querySelector("#personalizar-orcamento")`);
    await b.ev(setField("#personalizar-orcamento", "1000"));
    const verdict = await b.until(`/Não fecha|apertado|Cabe/.test(document.querySelector("#personalizar-orcamento")?.closest("[class*=tuneGroup]")?.innerText ?? "")`);
    await b.ev(`document.querySelector("#personalizar-orcamento")?.scrollIntoView({ block: "center" })`);
    await b.shot("personalizar-orcamento");
    return { ok: verdict, detail: await b.ev(`document.querySelector("#personalizar-orcamento")?.closest("[class*=tuneGroup]")?.querySelector("[role=status]")?.textContent ?? ""`) };
  });
  // 13/12: no "Aplicar" button: a budget typed right before leaving still counts.
  await check(b, "Personalizar: orçamento digitado vale mesmo saindo na hora", async () => {
    const open = `document.querySelector("#personalizar-botao")?.getAttribute("aria-expanded") === "true"`;
    if (!(await b.ev(open))) await b.ev(`document.querySelector("#personalizar-botao")?.click()`);
    await b.until(open);
    await wait(900);
    await b.ev(setField("#personalizar-orcamento", "7350"));
    await b.ev("history.back()");
    const ok = await b.until(`/[?&]orcamento=7350(&|$)/.test(location.search) && document.querySelector("#personalizar-botao")?.getAttribute("aria-expanded") !== "true"`, 8000);
    return { ok, detail: await b.ev(`new URLSearchParams(location.search).get("orcamento")`) };
  });
  // 13/12: one warning per place on the card; the others are inside "Por que aqui?".
  await check(b, "Roteiro: no máximo um aviso por parada", async () => {
    await b.go("/roteiro?destino=urubici&var=1&de=4106902&dias=6&mes=7&orcamento=2500&chegada=own_car&locomocao=ride_hailing&versao=mirantes", 12000);
    await b.until(`document.querySelectorAll("[id^=parada-]").length > 5`);
    const seen = await b.ev(`(() => { const stops = [...document.querySelectorAll("[id^=parada-]")]; const count = (x) => [...x.querySelectorAll("[class*=alertLine]")].filter((w) => !w.closest("details")).length; return JSON.stringify({ paradas: stops.length, maximo: Math.max(...stops.map(count)), dentro: document.querySelectorAll("[id^=parada-] details summary").length, mais: [...document.querySelectorAll("[id^=parada-] summary")].filter((x) => /Mais \\d+ aviso/.test(x.textContent)).length }); })()`);
    await b.ev(`[...document.querySelectorAll("[id^=parada-] summary")].find((x) => /Mais \\d+ aviso/.test(x.textContent))?.click()`);
    await wait(400);
    await b.ev(`[...document.querySelectorAll("[id^=parada-] summary")].find((x) => /Mais \\d+ aviso/.test(x.textContent))?.scrollIntoView({ block: "center" })`);
    await b.shot("roteiro-avisos");
    const n = JSON.parse(seen);
    return { ok: n.maximo === 1 && n.mais >= 1, detail: seen };
  });
  // 05/12: combined trip (stage A): one title for both cities, the drive on the moving day, a lodging per city.
  await b.go("/roteiro?destino=florianopolis&com=bombinhas&dias=7&de=4106902&chegada=own_car&mes=3", 12000);
  await check(b, "Cidades combinadas: título, dia de troca e uma hospedagem por cidade", async () => {
    await b.until(`!!document.querySelector("[class*=transferRow]")`, 15000);
    const h1 = await b.ev(`document.querySelector("h1")?.textContent ?? ""`);
    const stays = await b.ev(`[...document.querySelectorAll("h3")].filter((h) => /Onde ficar em/.test(h.textContent)).length`);
    await b.ev(`document.querySelector("[class*=transferRow]")?.scrollIntoView({ block: "center" })`);
    await b.shot("roteiro-cidades-combinadas");
    return { ok: /\+/.test(h1) && stays === 2, detail: `${h1} · ${stays} hospedagens` };
  });
  b.close();
}

// ---------------------------------------------------------------- Content pages (390 px, server-rendered)
{
  const b = await browser(390, 860, 9363);
  const overflow = `document.documentElement.scrollWidth - document.documentElement.clientWidth`;
  // 01/12: guides left the footer: a section on the home, "Guias" in the app bar and the /destinos index.
  await b.go("/");
  await check(b, "Home: guias abaixo do planejador e Guias no cabeçalho, sem rolagem lateral nem roteiro pronto", async () => {
    const cards = await b.ev(`document.querySelectorAll("section[aria-labelledby='guias'] h3 a[href^='/destinos/']").length`);
    const nav = await b.ev(`!!document.querySelector("header a[href='/destinos']")`);
    const pill = await b.ev(`/Protótipo/.test(document.querySelector("header").innerText)`);
    await b.ev(`document.getElementById("guias")?.scrollIntoView()`);
    await wait(300);
    const ready = await b.ev(`!!document.getElementById("exemplos")`);
    return { ok: cards >= 2 && nav && !pill && !ready && (await b.ev(overflow)) <= 0, detail: `${cards} cartões de guia na home · Guias no cabeçalho ${nav} · pill ${pill}` };
  });
  // 01/12: Sobre, Privacidade e Termos (pedido do tech lead e itens da pesquisa legal).
  for (const [path, needle] of [["/sobre", "Quem faz"], ["/privacidade", "no seu aparelho"], ["/termos", "guarda-vidas"]]) {
    await b.go(path);
    await check(b, `Institucional: ${path} no ar, com contato e sem rolagem lateral`, async () => {
      const text = await b.ev(`document.querySelector("main").innerText`);
      const mail = await b.ev(`!!document.querySelector("a[href^='mailto:']") || ${JSON.stringify(path)} !== "/sobre"`);
      return { ok: text.includes(needle) && mail && (await b.ev(overflow)) <= 0, detail: `${needle} ${text.includes(needle)}` };
    });
  }
  await b.go("/");
  await check(b, "Home: guias em cards com foto, atalhos das cidades e Ver todos", async () => {
    const cards = await b.ev(`document.querySelectorAll("section[aria-labelledby='guias'] li h3 a[href^='/destinos/']").length`);
    const photos = await b.ev(`document.querySelectorAll("section[aria-labelledby='guias'] li img").length`);
    const chips = await b.ev(`document.querySelectorAll("nav[aria-label='Guias por cidade'] a").length`);
    const all = await b.ev(`!!document.querySelector("section[aria-labelledby='guias'] a[href='/destinos']")`);
    await b.ev(`document.getElementById("guias")?.scrollIntoView({ block: "start" })`);
    await wait(400);
    return { ok: cards >= 6 && photos >= 4 && chips >= 4 && all && (await b.ev(overflow)) <= 0, detail: `${cards} cards · ${photos} fotos · ${chips} cidades` };
  });
  await b.go("/destinos");
  await check(b, "Conteúdo: /destinos lista as cidades e todos os guias", async () => {
    const guides = await b.ev(`document.querySelectorAll("h3 a[href^='/destinos/']").length`);
    const urubici = await b.ev(`!!document.querySelector("a[href='/destinos/urubici/inverno']")`);
    // The header (logo, Guias, Montar roteiro) fits the phone: every link visible and inside the screen.
    const header = await b.ev(`[...document.querySelectorAll("header a")].every((a) => { const r = a.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; })`);
    return { ok: guides >= 6 && urubici && header && (await b.ev(overflow)) <= 0, detail: `${guides} guias · Urubici ${urubici} · cabeçalho cabe ${header}` };
  });
  await check(b, "Conteúdo: /destinos com atalhos por cidade e rodapé com os hubs", async () => {
    const chips = await b.ev(`document.querySelectorAll("nav[aria-label='Cidades'] a[href^='#guias-']").length`);
    const footer = await b.ev(`[...document.querySelectorAll("footer a")].filter((a) => /^\\/destinos\\/[a-z-]+$/.test(a.getAttribute("href"))).length`);
    const all = await b.ev(`!!document.querySelector("#guias-florianopolis a[href='/destinos/florianopolis#todos-os-guias']")`);
    return { ok: chips >= 4 && footer >= 3 && all, detail: `${chips} atalhos · ${footer} hubs no rodapé · Ver todos → hub ${all}` };
  });
  await b.go("/destinos/bombinhas/com-criancas");
  await check(b, "Conteúdo: fim do guia com cards de Mais guias da cidade e outras cidades (no máximo 8) e o hub", async () => {
    const links = await b.ev(`document.querySelectorAll("nav[aria-labelledby='veja-tambem'] li h3 a").length`);
    const title = await b.ev(`document.getElementById("veja-tambem")?.textContent ?? ""`);
    await b.ev(`document.getElementById("veja-tambem")?.scrollIntoView({ block: "start" })`);
    await wait(300);
    const hub = await b.ev(`!!document.querySelector("nav[aria-labelledby='veja-tambem'] a[href='/destinos/bombinhas']")`);
    return { ok: hub && links >= 3 && links <= 8 && /Mais guias de Bombinhas/.test(title), detail: `${links} links · "${title}"` };
  });
  await b.go("/roteiro?destino=urubici&de=4106902&dias=4&mes=5&adultos=2&lugares=nature&categoria=conforto", 12000);
  await b.until(`!!document.getElementById("bate-volta-titulo")`, 20000);
  await b.ev(`document.getElementById("bate-volta-titulo")?.scrollIntoView({ block: "center" })`);
  await wait(300);
  await check(b, "Urubici: Corvo Branco no roteiro e bate-volta ao Rio do Rastro oferecido no Resumo", async () => {
    const corvo = await b.ev(`[...document.querySelectorAll("[id^=parada-]")].some((x) => /Corvo Branco/.test(x.textContent))`);
    const card = await b.ev(`document.getElementById("bate-volta-titulo")?.textContent ?? ""`);
    return { ok: corvo && /Rio do Rastro/.test(card), detail: `Corvo Branco ${corvo} · "${card}"` };
  });
  await b.ev(`[...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Pôr no roteiro")?.click()`);
  await b.until(`/quero=/.test(location.search) && [...document.querySelectorAll("[id^=parada-]")].some((x) => /Rio do Rastro/.test(x.textContent))`, 15000);
  await check(b, "Bate-volta: Pôr no roteiro vira um dia inteiro e o cartão some", async () => {
    const inTrip = await b.ev(`[...document.querySelectorAll("[id^=parada-]")].some((x) => /Rio do Rastro/.test(x.textContent))`);
    const card = await b.ev(`!!document.getElementById("bate-volta-titulo")`);
    return { ok: inTrip && !card, detail: `no roteiro ${inTrip} · cartão ${card}` };
  });
  // Paid programs (14/12/2026): one offered, accepted into the trip, with its booking page on the card.
  await b.go("/roteiro?destino=balneario-camboriu&de=3550308&dias=5&mes=1&adultos=2", 12000);
  await b.until(`!!document.getElementById("passeio-titulo")`, 20000);
  await check(b, "Passeio pago: oferecido no Resumo", async () => {
    const card = await b.ev(`document.getElementById("passeio-titulo")?.textContent ?? ""`);
    return { ok: /Barco pirata/.test(card), detail: `"${card}"` };
  });
  await b.ev(`document.getElementById("passeio-titulo")?.parentElement.querySelector("button")?.click()`);
  await b.until(`/inclui=boat/.test(location.search) && [...document.querySelectorAll("[id^=parada-]")].some((x) => /Barco pirata/.test(x.textContent))`, 15000);
  await b.ev(`[...document.querySelectorAll("[id^=parada-]")].find((x) => /Barco pirata/.test(x.textContent))?.scrollIntoView({ block: "center" })`);
  await wait(300);
  await check(b, "Passeio pago: Pôr no roteiro traz o barco, sem link da Civitatis (não é parceira), e o cartão some", async () => {
    const link = await b.ev(`[...document.querySelectorAll("[id^=parada-]")].find((x) => /Barco pirata/.test(x.textContent))?.querySelector("a[href*='civitatis.com']")?.textContent ?? ""`);
    const stop = await b.ev(`[...document.querySelectorAll("[id^=parada-]")].some((x) => /Barco pirata/.test(x.textContent))`);
    const card = await b.ev(`!!document.getElementById("passeio-titulo")`);
    return { ok: stop && !link && !card, detail: `"${link}" · cartão ${card}` };
  });
  await b.go(ITINERARY, 12000);
  await b.until(`[...document.querySelectorAll("summary")].some((x) => /Por que essas datas/.test(x.textContent))`, 20000);
  await b.ev(`(() => { const d = [...document.querySelectorAll("details")].find((x) => /Por que essas datas/.test(x.textContent)); if (!d) return; d.open = true; [...d.querySelectorAll("a")].find((a) => /outras datas/.test(a.textContent))?.click(); })()`);
  await b.until(`location.pathname === "/planejar"`, 10000);
  await b.until(`(() => { const r = document.querySelector("[aria-labelledby=quando]")?.getBoundingClientRect(); return !!r && r.top >= 0 && r.top < 160 })()`, 10000);
  await check(b, "Roteiro: Escolher outras datas abre o formulário rolado até Quando", async () => {
    const top = await b.ev(`Math.round(document.querySelector("[aria-labelledby=quando]")?.getBoundingClientRect().top ?? -1)`);
    return { ok: top >= 0 && top < 160, detail: `cartão a ${top}px do topo` };
  });
  await b.go(ITINERARY, 12000);
  await b.until(`!!document.getElementById("resumo")`, 20000);
  await check(b, "Roteiro: guia da cidade no Resumo, em nova aba", async () => {
    const a = await b.ev(`(() => { const a = document.querySelector("#resumo a[href='/destinos/florianopolis']"); a?.scrollIntoView({ block: "center" }); return a ? a.target : null })()`);
    await wait(300);
    return { ok: a === "_blank", detail: `target ${a}` };
  });
  await check(b, "Roteiro: Esse roteiro ajudou? sempre no fim, e abre o comentário depois da nota", async () => {
    const shown = await b.until(`!!document.querySelector("[data-qa-feedback=page]")`, 5000);
    if (!shown) return { ok: false, detail: "a caixa de avaliação não está no fim do roteiro" };
    await b.ev(`(() => { const s = document.querySelector("[data-qa-feedback=page]"); s?.scrollIntoView({ block: "center" }); s?.querySelector("button[aria-label='Nota 4 de 5']")?.click(); })()`);
    const ok = await b.until(`!!document.querySelector("[data-qa-feedback=page] textarea")`, 5000);
    await b.shot("roteiro-avaliar");
    return { ok, detail: ok ? "nota 4, comentário aberto" : "sem o campo de comentário" };
  });
  // The footer links (09/12/2026, tech lead): "Montar meu roteiro" opens a clean form at the top with "Me recomende";
  // "Conte sua viagem" glides to the text box and focuses it, from a guide and from the home itself.
  // Instant: guides scroll smoothly, and a click in the middle of that glide would leave a few pixels on the next page.
  const footerLink = (name) => `(() => { scrollTo({ top: document.body.scrollHeight, behavior: "instant" }); [...document.querySelectorAll("footer a")].find((a) => a.textContent.trim() === "${name}")?.click(); })()`;
  await b.go("/destinos/florianopolis/o-que-fazer");
  await b.ev(footerLink("Montar meu roteiro"));
  await b.until(`location.pathname === "/planejar"`, 10000);
  await check(b, "Rodapé: Montar meu roteiro abre o formulário no topo, com Me recomende", async () => {
    const ok = await b.until(`scrollY === 0 && [...document.querySelectorAll("[aria-pressed=true]")].some((x) => /Me recomende/.test(x.textContent))`, 10000);
    return { ok, detail: await b.ev(`location.search + " · scrollY " + scrollY`) };
  });
  await b.go("/destinos/florianopolis/o-que-fazer");
  await b.ev(footerLink("Conte sua viagem"));
  await b.until(`location.pathname === "/"`, 10000);
  await check(b, "Rodapé: Conte sua viagem (de um guia) foca a caixa de texto", async () => {
    const ok = await b.until(`document.activeElement?.tagName === "TEXTAREA"`, 8000);
    return { ok, detail: await b.ev(`document.activeElement?.tagName`) };
  });
  await b.ev(`document.activeElement?.blur(); scrollTo(0, 0)`);
  await b.ev(footerLink("Conte sua viagem"));
  await check(b, "Rodapé: Conte sua viagem (na home) rola e foca a caixa de texto", async () => {
    const ok = await b.until(`document.activeElement?.tagName === "TEXTAREA" && (() => { const top = document.getElementById("conte").getBoundingClientRect().top; return top >= 0 && top < 200; })()`, 8000);
    return { ok, detail: await b.ev(`document.activeElement?.tagName + " · topo " + Math.round(document.getElementById("conte").getBoundingClientRect().top)`) };
  });
  await b.go("/destinos/florianopolis");
  await check(b, "Conteúdo: hub de Floripa lista os guias, sem rolagem lateral", async () => {
    const guides = await b.ev(`document.querySelectorAll("h3 a[href^='/destinos/florianopolis/']").length`);
    return { ok: guides >= 5 && (await b.ev(overflow)) <= 0, detail: `${guides} guias` };
  });
  for (const page of ["onde-ficar", "com-criancas", "trilhas", "o-que-fazer", "dicas"]) {
    await b.go(`/destinos/florianopolis/${page}`);
    await check(b, `Conteúdo: /${page} com dados estruturados, convite e sem rolagem lateral`, async () => {
      const ld = await b.ev(`(() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent).map((x) => x["@type"]).join(",") } catch { return "" } })()`);
      const invite = await b.ev(`!!document.querySelector("a[href^='/planejar?']")`);
      const extra = await b.ev(overflow);
      // 01/12: the byline says "Conteúdo revisado por…" and never mentions AI or open data.
      const byline = await b.ev(`[...document.querySelectorAll("p, li")].find((p) => /revisado por/.test(p.textContent))?.textContent ?? ""`);
      const bylineOk = /Conteúdo revisado por/.test(byline) && !/\bIA\b|dados abertos/.test(byline);
      return { ok: /BreadcrumbList/.test(ld) && /Article/.test(ld) && invite && extra <= 0 && bylineOk, detail: `${ld} · convite ${invite} · sobra ${extra}px · assinatura ${bylineOk}` };
    });
  }
  // 02/12: lote 2 — "N dias" from the engine, the state holidays page and the Bombinhas hub.
  await b.go("/destinos/florianopolis/3-dias");
  await check(b, "Conteúdo: 3 dias com roteiro do motor (dias, paradas, TouristTrip) e link para ajustar", async () => {
    const days = await b.ev(`document.querySelectorAll("ol[class*=exampleDays] > li").length`);
    const ld = await b.ev(`document.querySelector('script[type="application/ld+json"]').textContent.includes("TouristTrip")`);
    const adjust = await b.ev(`!!document.querySelector("a[href^='/planejar?']")`);
    const osm = await b.ev(`/\\bno OSM\\b|segundo o OSM/.test(document.querySelector("main").innerText)`);
    return { ok: days === 3 && ld && adjust && !osm && (await b.ev(overflow)) <= 0, detail: `${days} dias · TouristTrip ${ld} · OSM no texto ${osm}` };
  });
  await b.go("/destinos/santa-catarina/feriados-2027");
  await check(b, "Conteúdo: feriados 2027 (página de estado) com tabela e feriadões", async () => {
    const rows = await b.ev(`document.querySelectorAll("table tbody tr").length`);
    const crumb = await b.ev(`document.querySelector("nav[aria-label='Você está em']").innerText`);
    return { ok: rows >= 12 && /Santa Catarina/.test(crumb) && (await b.ev(overflow)) <= 0, detail: `${rows} feriados · ${crumb.replace(/\n/g, " ")}` };
  });
  await b.go("/destinos/bombinhas");
  await check(b, "Conteúdo: hub de Bombinhas com 5 guias", async () => {
    const guides = await b.ev(`document.querySelectorAll("h3 a[href^='/destinos/bombinhas/']").length`);
    return { ok: guides >= 5 && (await b.ev(overflow)) <= 0, detail: `${guides} guias` };
  });
  await b.go("/destinos/balneario-camboriu");
  await check(b, "Conteúdo: hub de Balneário Camboriú com 6 guias", async () => {
    const guides = await b.ev(`document.querySelectorAll("h3 a[href^='/destinos/balneario-camboriu/']").length`);
    return { ok: guides >= 6 && (await b.ev(overflow)) <= 0, detail: `${guides} guias` };
  });
  await b.go("/destinos/balneario-camboriu/o-que-fazer");
  await check(b, "Conteúdo: BC o que fazer com fotos revisadas e sem rolagem lateral", async () => {
    const photos = await b.ev(`document.querySelectorAll("article img").length`);
    return { ok: photos >= 4 && (await b.ev(overflow)) <= 0, detail: `${photos} fotos` };
  });
  // 28/12/2026: tickets with our coupon. Every seller link is ours, marked as an ad, and never on a page without one.
  for (const [path, min] of [["/destinos/balneario-camboriu/com-criancas", 1], ["/destinos/balneario-camboriu/parque-unipraias", 1]]) {
    await b.go(path);
    await check(b, `Ingressos: ${path} com link nosso, cupom e aviso de parceiro`, async () => {
      const sel = `a[href*="parksnet.com.br"], a[href^="/i/"]`;
      const links = await b.ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].map((a) => ({ href: a.getAttribute("href"), rel: a.rel }))`);
      const ours = links.every((l) => /bookingAgency=8017|^\/i\/[a-z0-9-]+\?de=ig(&interno=1)?$/.test(l.href) && /sponsored/.test(l.rel) && /nofollow/.test(l.rel));
      const text = await b.ev(`document.querySelector("main").innerText`);
      await b.ev(`document.querySelector(${JSON.stringify(sel)})?.scrollIntoView({ block: "center" })`);
      await wait(300);
      return { ok: links.length >= min && ours && /ROTEIROSC/.test(text) && /link de parceiro/i.test(text) && (await b.ev(overflow)) <= 0, detail: `${links.length} links · todos nossos ${ours}` };
    });
  }
  await b.go("/destinos/balneario-camboriu/praia-de-taquarinhas");
  await check(b, "Lugar: Taquarinhas com foto, Bom saber (mar agitado), perto daqui e guias", async () => {
    const photo = await b.ev(`!!document.querySelector("article img")`);
    const text = await b.ev(`document.querySelector("article")?.textContent ?? ""`);
    const ld = await b.ev(`[...document.querySelectorAll("script[type='application/ld+json']")].map((x) => x.textContent).join(" ")`);
    return { ok: photo && /Bom saber/.test(text) && /Mar agitado/.test(text) && /Perto daqui/.test(text) && /Nos nossos guias/.test(text) && /"Beach"/.test(ld) && (await b.ev(overflow)) <= 0, detail: `foto ${photo} · Beach ${/"Beach"/.test(ld)}` };
  });
  await b.go("/destinos/balneario-camboriu");
  await check(b, "Hub de BC com os lugares em fotos", async () => {
    const tiles = await b.ev(`document.querySelectorAll("a[href^='/destinos/balneario-camboriu/'] img").length`);
    await b.ev(`document.getElementById("lugares")?.scrollIntoView({ block: "start" })`);
    await wait(400);
    return { ok: tiles >= 5, detail: `${tiles} lugares` };
  });
  await b.go("/destinos/balneario-camboriu/o-que-fazer");
  await check(b, "Guia de BC liga os lugares às páginas deles", async () => {
    const links = await b.ev(`document.querySelectorAll("h3 a[href='/destinos/balneario-camboriu/parque-unipraias']").length`);
    return { ok: links >= 1, detail: `${links} link(s) para o Unipraias` };
  });
  await b.go("/destinos/balneario-camboriu/3-dias");
  await check(b, "Conteúdo: BC 3 dias com o dia do Beto Carrero no meio", async () => {
    const days = await b.ev(`document.querySelectorAll("ol[class*=exampleDays] > li").length`);
    const park = await b.ev(`[...document.querySelectorAll("ol[class*=exampleDays] > li")].findIndex((li) => /Beto Carrero/.test(li.textContent))`);
    return { ok: days === 3 && park === 1, detail: `${days} dias · parque no dia ${park + 1}` };
  });
  b.close();
}

// ---------------------------------------------------------------- Content pages on the desktop (1440 px)
{
  const b = await browser(1440, 900, 9364);
  await b.go("/destinos/florianopolis/onde-ficar");
  await check(b, "Conteúdo (desktop): texto largo com lateral fixa de sumário e planejador", async () => {
    const [main, aside] = await b.ev(`["[class*=guideMain]", "[class*=guideAside]"].map((q) => Math.round(document.querySelector(q).getBoundingClientRect().width))`);
    const links = await b.ev(`document.querySelectorAll("[class*=guideAside] a[href^='#secao-']").length`);
    const chipsHidden = await b.ev(`getComputedStyle(document.querySelector("nav[class*=guideInline]")).display === "none"`);
    await b.ev(`window.scrollTo(0, 2500)`);
    await wait(400);
    const top = await b.ev(`Math.round(document.querySelector("[class*=guideAside]").getBoundingClientRect().top)`);
    return { ok: main >= 680 && aside >= 280 && links >= 3 && chipsHidden && top >= 60 && top <= 120, detail: `texto ${main}px · lateral ${aside}px · ${links} seções · chips escondidos ${chipsHidden} · lateral a ${top}px do topo após rolar` };
  });
  b.close();
}

const failed = results.filter((r) => !r.ok);
const md = [
  `# QA da jornada — ${stamp}`,
  "",
  `Base: ${BASE} · ${results.length - failed.length}/${results.length} passaram`,
  "",
  ...results.map((r) => `- ${r.ok ? "✅" : "❌"} **${r.name}**${r.detail ? ` — ${r.detail}` : ""} (${r.file})`),
  "",
].join("\n");
writeFileSync(join(OUT, "report.md"), md);
writeFileSync(join(OUT, "report.json"), JSON.stringify({ base: BASE, stamp, results }, null, 2));
console.log(`\n${results.length - failed.length}/${results.length} passaram · relatório e prints em ${OUT}`);
process.exit(failed.length ? 1 : 0);
