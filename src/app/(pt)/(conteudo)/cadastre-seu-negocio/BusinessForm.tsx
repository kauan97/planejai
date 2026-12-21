"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { doesTours, doesTransfer, offersFor, type Offer } from "@/app/api/negocio/offers";
import type { TourOption } from "@/app/api/negocio/tours";
import { SITE } from "@/app/site";
import { track } from "../../(app)/_ui/track";
import s from "../../(app)/prototipo.module.css";

/**
 * The "Cadastre seu negócio" form (21/12/2026): plain JSON to /api/negocio, checked again by Zod there
 * (src/app/api/negocio/business.ts). The same names and limits as the server; no zod here (client bundle).
 */
const TYPES = [
  ["hospedagem", "Hospedagem"],
  ["restaurante", "Restaurante ou café"],
  ["bar", "Bar ou balada"],
  ["passeio", "Passeio"],
  ["atracao", "Atração ou parque"],
  ["transfer", "Transfer ou traslado"],
  ["outro", "Outro"],
] as const;
const PRICES = [
  ["economico", "Econômico"],
  ["conforto", "Conforto"],
  ["luxo", "Luxo"],
] as const;
/** The same offer reads differently per type ("ingresso online" for an attraction). */
const OFFER_LABEL_BY_TYPE: Partial<Record<string, Partial<Record<Offer, string>>>> = {
  restaurante: { reserva_online: "Reserva de mesa online" },
  bar: { reserva_online: "Reserva de mesa online" },
  atracao: { reserva_online: "Ingresso online" },
  transfer: { acessivel: "Veículo acessível para cadeira de rodas", pet: "Leva pet" },
};
/** Examples per type: what an owner of that kind of place should tell (examples only, never stored as data). */
const HOURS: Record<string, [string, string]> = {
  hospedagem: ["Check-in, check-out e temporada", "Ex.: check-in à tarde, check-out de manhã; aberto o ano todo"],
  restaurante: ["Horários", "Ex.: ter a dom, almoço e jantar; fecha em junho"],
  bar: ["Horários", "Ex.: qui a sáb à noite; música ao vivo na sexta"],
  passeio: ["Saídas e temporada", "Ex.: saídas diárias de dezembro a março, só com tempo bom"],
  atracao: ["Horários", "Ex.: ter a dom; fecha na segunda e em dia de chuva forte"],
  transfer: ["Horário de atendimento", "Ex.: todos os dias, com reserva antecipada"],
  outro: ["Horários", "Ex.: seg a sáb, horário comercial"],
};
const ABOUT: Record<string, string> = {
  hospedagem: "O que a hospedagem tem de especial e o que o hóspede precisa saber antes (acesso, estrada de chão, escadas)",
  restaurante: "A especialidade da casa e o que o cliente precisa saber antes (fila, reserva, cardápio infantil)",
  bar: "O estilo da casa, a música e o que o cliente precisa saber antes",
  passeio: "O que o passeio inclui, de onde sai e o que levar",
  atracao: "O que ver, quanto tempo reservar para a visita e o que saber antes",
  transfer: "Com quanto tempo de antecedência reservar, quanto tempo espera no aeroporto, se o preço inclui pedágio",
  outro: "O que faz a visita valer a pena e o que o viajante precisa saber antes",
};
/** Labels of the offers; which ones show for each type comes from offersFor (shared with the server). */
const OFFER_LABEL: Record<Offer, string> = {
  pet: "Aceita pet",
  criancas: "Boa para crianças",
  acessivel: "Acessível para cadeira de rodas",
  estacionamento: "Estacionamento",
  cafe: "Café da manhã incluso",
  reserva_online: "Reserva online",
  cadeirinha: "Cadeirinha ou assento infantil",
  aeroporto: "Busca no aeroporto ou na rodoviária",
  noturno: "Atende à noite (22h às 6h)",
  grupo: "Van para grupos (5 pessoas ou mais)",
  bagagem: "Leva prancha, bike ou carrinho de bebê",
  privativo: "Transfer privativo",
  compartilhado: "Transfer compartilhado",
  espera_voo: "Espera voo atrasado",
  cartao_estrangeiro: "Aceita cartão estrangeiro",
  tambem_passeio: "Também faz passeios",
  tambem_transfer: "Também faz transfer",
};

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,80}\.[a-z]{2,}$/i;
const PHONE = /^\+?\d{10,13}$/;
const digits = (v: string) => v.replace(/[\s().-]/g, "");
/** A house number, or "s/n" (and the ways people write it) for places without one. */
const NUMBER = /^(\d{1,6}[a-z]?|s\/n|sn|s\.n\.?|sem n[uú]mero)$/;

/** Loose shape of a listing link (the server is the strict one: own host only, query string dropped). */
const LISTING = {
  booking: /^(https?:\/\/)?(www\.|m\.)?booking\.com\/[^\s]{2,}$/i,
  airbnb: /^(https?:\/\/)?(www\.|m\.)?airbnb\.(com|com\.[a-z]{2}|[a-z]{2})\/[^\s]{2,}$/i,
};

type City = { id: string; name: string; ibge: string[] };
type CepNote = { kind: "ok" | "street" | "outside" | "unknown" | "offline"; text: string };

/**
 * ViaCEP (free, no key; only the business CEP leaves the device): street, neighborhood and town. Small towns such as
 * Bombinhas have one CEP for the whole town, so the street often comes empty and is typed by hand.
 */
export async function lookupCep(cep: string, cities: City[], fetcher: typeof fetch = fetch): Promise<{ street: string; city: string | null; note: CepNote }> {
  try {
    const res = await fetcher(`https://viacep.com.br/ws/${cep}/json/`);
    const j = (await res.json()) as { erro?: unknown; logradouro?: string; bairro?: string; localidade?: string; ibge?: string };
    if (!res.ok || j.erro) return { street: "", city: null, note: { kind: "unknown", text: "Não achamos esse CEP. Confira os números ou siga preenchendo." } };
    const city = cities.find((c) => c.ibge.includes(j.ibge ?? "")) ?? null;
    const street = [j.logradouro, j.bairro].filter(Boolean).join(", ");
    if (!city) return { street, city: null, note: { kind: "outside", text: `${j.localidade ?? "Esse CEP"} ainda não está entre as cidades do Roteiro SC. Pode cadastrar mesmo assim, escolhendo a cidade mais próxima.` } };
    if (!j.logradouro) return { street, city: city.id, note: { kind: "street", text: `CEP geral de ${j.localidade}: escreva a rua e o bairro.` } };
    return { street, city: city.id, note: { kind: "ok", text: `${j.localidade}: confira a rua e o bairro.` } };
  } catch {
    return { street: "", city: null, note: { kind: "offline", text: "Não conseguimos buscar o CEP agora. Preencha a rua e a cidade." } };
  }
}
/** "48999990000" → "(48) 99999-9999"; landlines "(48) 3333-4444"; "+55…" keeps the country code. Partial input stays partial. */
export function maskPhone(raw: string): string {
  let d = raw.replace(/\D/g, "");
  const intl = raw.trim().startsWith("+");
  let prefix = "";
  if (intl || (d.startsWith("55") && d.length > 11)) {
    prefix = `+${d.slice(0, 2)} `;
    d = d.slice(2);
  }
  d = d.slice(0, 11);
  if (d.length <= 2) return prefix + (d ? `(${d}` : "");
  const area = `(${d.slice(0, 2)}) `;
  const rest = d.slice(2);
  const cut = rest.startsWith("9") ? 5 : 4;
  return prefix + area + (rest.length > cut ? `${rest.slice(0, cut)}-${rest.slice(cut)}` : rest);
}

/**
 * The contact field takes both: digits (and phone punctuation) are a WhatsApp and get the phone mask; a letter or "@"
 * makes it an e-mail, without spaces and in lower case.
 */
export function maskContact(raw: string): { value: string; kind: "phone" | "email" | "empty" } {
  if (!raw.trim()) return { value: "", kind: "empty" };
  if (/[a-z@]/i.test(raw)) return { value: raw.replace(/\s+/g, "").toLowerCase(), kind: "email" };
  return { value: maskPhone(raw), kind: "phone" };
}

export const contactOk = (v: string) => EMAIL.test(v.trim()) || PHONE.test(digits(v.trim()));

type State = "idle" | "sending" | "sent" | "invalid" | "failed";
/** Where a business reaches us when the form fails (tech lead, 21/12/2026). */
const HELP_EMAIL = SITE.email;
/** Opens the chat with a ready message; the person only adds the business details. */
const HELP_WHATSAPP = `https://wa.me/5512981860481?text=${encodeURIComponent("Olá! Tentei cadastrar meu negócio no site do Roteiro SC e não consegui. Seguem os dados:")}`;
const INVALID = "Faltou algum campo obrigatório. Confira os campos marcados acima.";

type Field = "nome" | "cep" | "destino" | "endereco" | "numero" | "passeios" | "rotas" | "booking" | "airbnb" | "whatsapp" | "contato_nome" | "contato" | "consentimento";
const ERROR: Record<Field, string> = {
  nome: "Informe o nome do negócio.",
  cep: "Informe o CEP com 8 números.",
  destino: "Escolha a cidade.",
  endereco: "Informe a rua e o bairro.",
  numero: "Informe o número, ou marque “Sem número”.",
  passeios: "Marque ao menos um passeio ou escreva em “Outros passeios”.",
  rotas: "Diga as rotas e as áreas que vocês atendem.",
  booking: "Cole o link do anúncio no Booking (booking.com/hotel/...), ou deixe em branco.",
  airbnb: "Cole o link do anúncio no Airbnb (airbnb.com.br/rooms/...), ou deixe em branco.",
  whatsapp: "Use o WhatsApp com DDD, só números, ou deixe em branco.",
  contato_nome: "Informe seu nome.",
  contato: "Use um e-mail (nome@exemplo.com) ou um WhatsApp com DDD.",
  consentimento: "Marque a autorização para podermos falar com você.",
};
const ORDER: Field[] = ["nome", "cep", "destino", "endereco", "numero", "passeios", "rotas", "booking", "airbnb", "whatsapp", "contato_nome", "contato", "consentimento"];

/** The same rules as the server (src/app/api/negocio/business.ts), field by field, for messages next to each one. */
/** `need`: the transfer routes and the tours are required only for those types (doesTransfer, doesTours). */
export function checkFields(v: Record<Exclude<Field, "passeios" | "rotas">, string> & Partial<Record<"passeios" | "rotas", string>>, need = { rotas: false, passeios: false }): Field[] {
  const bad: Field[] = [];
  if (v.nome.trim().length < 2) bad.push("nome");
  if (!/^\d{8}$/.test(digits(v.cep))) bad.push("cep");
  if (!v.destino) bad.push("destino");
  if (v.endereco.trim().length < 3) bad.push("endereco");
  if (!NUMBER.test(v.numero.trim().toLowerCase())) bad.push("numero");
  if (need.passeios && !(v.passeios ?? "").trim()) bad.push("passeios");
  if (need.rotas && (v.rotas ?? "").trim().length < 3) bad.push("rotas");
  if (v.booking.trim() && !LISTING.booking.test(v.booking.trim())) bad.push("booking");
  if (v.airbnb.trim() && !LISTING.airbnb.test(v.airbnb.trim())) bad.push("airbnb");
  if (v.whatsapp.trim() && !PHONE.test(digits(v.whatsapp.trim()))) bad.push("whatsapp");
  if (v.contato_nome.trim().length < 2) bad.push("contato_nome");
  if (!contactOk(v.contato)) bad.push("contato");
  if (v.consentimento !== "on") bad.push("consentimento");
  return bad;
}

export function BusinessForm({ cities, tours }: { cities: City[]; tours: Record<string, TourOption[]> }) {
  const id = useId();
  const [state, setState] = useState<State>("idle");
  const [errors, setErrors] = useState<Field[]>([]);
  const [round, setRound] = useState(0);
  const [cepNote, setCepNote] = useState<CepNote | null>(null);
  const [tipo, setTipo] = useState("hospedagem");
  const [alsoTransfer, setAlsoTransfer] = useState(false);
  const [alsoTours, setAlsoTours] = useState(false);
  const [city, setCity] = useState("");
  const showTours = doesTours(tipo, alsoTours ? ["tambem_passeio"] : []);
  const cityTours = tours[city] ?? [];
  const needsRoutes = doesTransfer(tipo, alsoTransfer ? ["tambem_transfer"] : []);
  const offers = offersFor(tipo, alsoTransfer ? ["tambem_transfer"] : []);
  const [noNumber, setNoNumber] = useState(false);
  const [contactKind, setContactKind] = useState<"phone" | "email" | "empty">("empty");

  /** Mask as the person types; the message only after leaving the field (no red while still typing). */
  function onContact(input: HTMLInputElement) {
    const m = maskContact(input.value);
    if (m.value !== input.value) input.value = m.value;
    setContactKind(m.kind);
    if (errors.includes("contato") && contactOk(m.value)) setErrors((e) => e.filter((k) => k !== "contato"));
  }
  function checkOnBlur(name: "contato" | "whatsapp", value: string) {
    const bad = name === "contato" ? Boolean(value.trim()) && !contactOk(value) : Boolean(value.trim()) && !PHONE.test(digits(value));
    setErrors((e) => (bad ? (e.includes(name) ? e : [...e, name]) : e.filter((k) => k !== name)));
  }
  const looked = useRef("");

  async function onCep(input: HTMLInputElement) {
    const d = digits(input.value).replace(/\D/g, "").slice(0, 8);
    input.value = d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
    if (d.length !== 8 || looked.current === d) return;
    looked.current = d;
    const form = input.form!;
    const r = await lookupCep(d, cities);
    setCepNote(r.note);
    const street = form.elements.namedItem("endereco") as HTMLInputElement;
    const city = form.elements.namedItem("destino") as HTMLSelectElement;
    if (r.street && !street.value.trim()) street.value = r.street;
    if (r.city) {
      city.value = r.city;
      setCity(r.city);
    }
    setErrors((e) => e.filter((k) => k !== "cep" && (k !== "destino" || !r.city)));
    (form.elements.namedItem(r.note.kind === "ok" ? "numero" : "endereco") as HTMLInputElement).focus();
  }
  const thanks = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement & HTMLParagraphElement>(null);
  const f = (name: string) => `${id}-${name}`;
  // The form is long and the thanks card short: once it is on screen, bring it into view and give it the focus.
  useEffect(() => {
    if (state !== "sent" || !thanks.current) return;
    thanks.current.scrollIntoView({ block: "center" });
    thanks.current.focus({ preventScroll: true });
  }, [state]);

  function showErrors(bad: Field[], form: HTMLFormElement) {
    setErrors(bad);
    setState("invalid");
    requestAnimationFrame(() => {
      const first = ORDER.find((k) => bad.includes(k));
      const el = first ? form.querySelector<HTMLElement>(first === "passeios" ? '[name="passeios"], [name="passeios_outros"]' : `[name="${first}"]`) : null;
      if (el) {
        el.focus();
        el.scrollIntoView({ block: "center" });
      } else message.current?.scrollIntoView({ block: "center" });
    });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (k: string) => String(data.get(k) ?? "").trim();
    const numero = data.get("sem_numero") === "on" ? "s/n" : text("numero");
    const passeios = [...data.getAll("passeios").map(String), text("passeios_outros")].join(" ").trim();
    const bad = checkFields({ ...(Object.fromEntries(ORDER.map((k) => [k, text(k)])) as Record<Field, string>), numero, passeios }, { rotas: needsRoutes, passeios: showTours });
    if (bad.length) return showErrors(bad, form);
    setErrors([]);
    setState("sending");
    const body = {
      tipo: text("tipo"),
      nome: text("nome"),
      destino: text("destino"),
      endereco: text("endereco"),
      cep: text("cep"),
      numero,
      complemento: text("complemento") || undefined,
      booking: text("booking") || undefined,
      airbnb: text("airbnb") || undefined,
      site: text("site") || undefined,
      whatsapp: text("whatsapp") || undefined,
      horarios: text("horarios") || undefined,
      faixa: text("faixa") || undefined,
      oferece: data.getAll("oferece").map(String),
      rotas: text("rotas") || undefined,
      passeios: data.getAll("passeios").map(String),
      passeios_outros: text("passeios_outros") || undefined,
      descricao: text("descricao") || undefined,
      contato_nome: text("contato_nome"),
      contato: text("contato"),
      consentimento: data.get("consentimento") === "on",
      site_url: text("site_url") || undefined,
    };
    try {
      const res = await fetch("/api/negocio", { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify(body) });
      // Any 4xx or 5xx: the fields already passed the same checks here, so the person gets a way to reach us.
      const next: State = res.ok ? "sent" : "failed";
      setState(next);
      // One anonymous count per business sent, with where the visit came from (via): the bio, a story, WhatsApp...
      if (next === "sent") track("negocio", "-", String(Date.now()));
      if (next !== "sent") requestAnimationFrame(() => message.current?.scrollIntoView({ block: "center" }));
    } catch {
      setState("failed");
      requestAnimationFrame(() => message.current?.scrollIntoView({ block: "center" }));
    }
  }

  if (state === "sent")
    return (
      <div ref={thanks} tabIndex={-1} className={s.bizThanks} role="status">
        <strong>Recebemos seu cadastro. Obrigado!</strong>
        <p>Uma pessoa vai conferir antes de entrar no app. Só falamos com você se precisarmos de algum detalhe.</p>
        <div className={s.bizThanksActions}>
          <button
            type="button"
            className={s.btn}
            onClick={() => {
              setState("idle");
              setCepNote(null);
              setContactKind("empty");
              setTipo("hospedagem");
              setAlsoTransfer(false);
              setAlsoTours(false);
              setCity("");
              setNoNumber(false);
              looked.current = "";
              setRound((r) => r + 1);
            }}
          >
            Cadastrar outro negócio
          </button>
          <Link href="/">Voltar ao início</Link>
        </div>
      </div>
    );

  const invalid = (k: Field) => errors.includes(k);
  const aria = (k: Field) => (invalid(k) ? { "aria-invalid": true as const, "aria-describedby": f(`${k}-erro`) } : {});
  const hint = (k: Field) =>
    invalid(k) && (
      <span id={f(`${k}-erro`)} className={s.warnText}>
        {ERROR[k]}
      </span>
    );

  return (
    <form key={round} className={s.bizForm} onSubmit={submit} noValidate>
      <fieldset className={s.bizSet}>
        <legend className={s.bizLegend}>O negócio</legend>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("tipo")}>Tipo</label>
          <select className={s.select} id={f("tipo")} name="tipo" defaultValue="hospedagem" onChange={(e) => {
            setTipo(e.currentTarget.value);
            setAlsoTransfer(false);
            setAlsoTours(false);
          }}>
            {TYPES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("nome")}>Nome do negócio</label>
          <input className={s.input} id={f("nome")} name="nome" maxLength={120} autoComplete="organization" {...aria("nome")} />
          {hint("nome")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("cep")}>CEP</label>
          <input
            className={`${s.input} ${s.bizShort}`}
            id={f("cep")}
            name="cep"
            inputMode="numeric"
            autoComplete="off"
            maxLength={9}
            placeholder="00000-000"
            onChange={(e) => void onCep(e.currentTarget)}
            {...aria("cep")}
          />
          {hint("cep")}
          {cepNote && (
            <span className={`${s.small} ${cepNote.kind === "ok" ? s.muted : ""}`} role="status">
              {cepNote.text}
            </span>
          )}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("destino")}>Cidade</label>
          <select className={s.select} id={f("destino")} name="destino" defaultValue="" onChange={(e) => setCity(e.currentTarget.value)} {...aria("destino")}>
            <option value="" disabled>Escolha a cidade</option>
            {cities.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {hint("destino")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("endereco")}>Rua e bairro</label>
          <input className={s.input} id={f("endereco")} name="endereco" maxLength={200} autoComplete="off" placeholder="Ex.: Rua Pitangueira, Bombas" {...aria("endereco")} />
          {hint("endereco")}
        </div>
        <div className={s.bizRow}>
          <div className={s.field}>
            <label className={s.label} htmlFor={f("numero")}>Número</label>
            <input
              className={s.input}
              id={f("numero")}
              name="numero"
              inputMode="numeric"
              maxLength={7}
              autoComplete="off"
              disabled={noNumber}
              {...aria("numero")}
            />
            {hint("numero")}
            <label className={s.bizCheck}>
              <input
                type="checkbox"
                name="sem_numero"
                checked={noNumber}
                onChange={(e) => {
                  const on = e.currentTarget.checked;
                  setNoNumber(on);
                  if (!on) return;
                  const number = e.currentTarget.form?.elements.namedItem("numero") as HTMLInputElement | null;
                  if (number) number.value = "";
                  setErrors((er) => er.filter((k) => k !== "numero"));
                }}
              />
              Sem número
            </label>
          </div>
          <div className={s.field}>
            <label className={s.label} htmlFor={f("complemento")}>
              Complemento <span className={s.muted}>(opcional)</span>
            </label>
            <input className={s.input} id={f("complemento")} name="complemento" maxLength={120} autoComplete="off" placeholder="Ex.: estrada geral, km 3" />
          </div>
        </div>

        {showTours && (
          <fieldset className={s.bizChecks}>
            <legend className={s.label}>Quais passeios vocês fazem</legend>
            {hint("passeios")}
            {!city ? (
              <p className={`${s.small} ${s.muted}`}>Escolha a cidade para ver os passeios que já estão no Roteiro SC.</p>
            ) : (
              cityTours.map((t) => (
                <label key={t.id} className={s.bizCheck}>
                  <input type="checkbox" name="passeios" value={t.id} /> {t.name}
                </label>
              ))
            )}
            <div className={s.field}>
              <label className={s.label} htmlFor={f("passeios_outros")}>
                {cityTours.length ? "Outros passeios" : "Quais passeios"} <span className={s.muted}>(um por linha ou separados por vírgula)</span>
              </label>
              <textarea className={`${s.input} ${s.bizText}`} id={f("passeios_outros")} name="passeios_outros" maxLength={300} rows={3} aria-invalid={errors.includes("passeios") || undefined} placeholder="Ex.: catamarã saindo da Beira-Mar, Ilha do Francês, escuna em Canasvieiras" />
            </div>
          </fieldset>
        )}

      </fieldset>

      <fieldset className={s.bizSet}>
        <legend className={s.bizLegend}>Detalhes do negócio</legend>
        <p className={`${s.small} ${s.muted}`}>Quanto mais completo, melhor o negócio aparece no roteiro de quem vem para cá.</p>
        {needsRoutes && (
          <div className={`${s.field} ${s.bizWide}`}>
            <label className={s.label} htmlFor={f("rotas")}>Rotas e áreas atendidas</label>
            <input className={s.input} id={f("rotas")} name="rotas" maxLength={300} placeholder="Ex.: aeroporto de Florianópolis → toda a Ilha, Garopaba e Urubici" {...aria("rotas")} />
            {hint("rotas")}
          </div>
        )}
        <div className={s.field}>
          <label className={s.label} htmlFor={f("site")}>Site ou Instagram <span className={s.muted}>(opcional)</span></label>
          <input className={s.input} id={f("site")} name="site" maxLength={200} inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="@seunegocio ou site" />
        </div>
        {tipo === "hospedagem" && (
          <>
            <div className={s.field}>
              <label className={s.label} htmlFor={f("booking")}>Link do anúncio no Booking <span className={s.muted}>(opcional)</span></label>
              <input className={s.input} id={f("booking")} name="booking" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={1000} placeholder="https://www.booking.com/hotel/br/..." {...aria("booking")} />
              {hint("booking")}
            </div>
            <div className={s.field}>
              <label className={s.label} htmlFor={f("airbnb")}>Link do anúncio no Airbnb <span className={s.muted}>(opcional)</span></label>
              <input className={s.input} id={f("airbnb")} name="airbnb" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={1000} placeholder="https://www.airbnb.com.br/rooms/..." {...aria("airbnb")} />
              {hint("airbnb")}
            </div>
          </>
        )}
        <div className={s.field}>
          <label className={s.label} htmlFor={f("whatsapp")}>WhatsApp do negócio <span className={s.muted}>(opcional)</span></label>
          <input
            className={s.input}
            id={f("whatsapp")}
            name="whatsapp"
            type="tel"
            inputMode="tel"
            maxLength={20}
            placeholder="(48) 99999-9999"
            onChange={(e) => {
              const v = maskPhone(e.currentTarget.value);
              if (v !== e.currentTarget.value) e.currentTarget.value = v;
            }}
            onBlur={(e) => checkOnBlur("whatsapp", e.currentTarget.value)}
            {...aria("whatsapp")}
          />
          {hint("whatsapp")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("horarios")}>
            {(HOURS[tipo] ?? HOURS.outro!)[0]} <span className={s.muted}>(opcional)</span>
          </label>
          <input className={s.input} id={f("horarios")} name="horarios" maxLength={300} placeholder={(HOURS[tipo] ?? HOURS.outro!)[1]} />
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("faixa")}>Faixa de preço <span className={s.muted}>(opcional)</span></label>
          <select className={s.select} id={f("faixa")} name="faixa" defaultValue="">
            <option value="">Prefiro não dizer</option>
            {PRICES.map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <fieldset className={s.bizChecks}>
          <legend className={s.label}>O que oferece <span className={s.muted}>(marque o que valer)</span></legend>
          {offers.map((v) => (
            <label key={v} className={s.bizCheck}>
              <input type="checkbox" name="oferece" value={v} onChange={v === "tambem_transfer" ? (e) => setAlsoTransfer(e.currentTarget.checked) : v === "tambem_passeio" ? (e) => setAlsoTours(e.currentTarget.checked) : undefined} /> {OFFER_LABEL_BY_TYPE[tipo]?.[v] ?? OFFER_LABEL[v]}
            </label>
          ))}
        </fieldset>
        <div className={`${s.field} ${s.bizWide}`}>
          <label className={s.label} htmlFor={f("descricao")}>Conte em poucas linhas <span className={s.muted}>(opcional)</span></label>
          <textarea className={`${s.input} ${s.bizText}`} id={f("descricao")} name="descricao" maxLength={600} rows={4} placeholder={needsRoutes && tipo !== "transfer" ? `${ABOUT.passeio}; e, no transfer, se o preço inclui pedágio` : (ABOUT[tipo] ?? ABOUT.outro)} />
        </div>
      </fieldset>

      <fieldset className={s.bizSet}>
        <legend className={s.bizLegend}>Quem está cadastrando</legend>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("contato_nome")}>Seu nome</label>
          <input className={s.input} id={f("contato_nome")} name="contato_nome" maxLength={80} autoComplete="name" {...aria("contato_nome")} />
          {hint("contato_nome")}
        </div>
        <div className={s.field}>
          <label className={s.label} htmlFor={f("contato")}>Seu e-mail ou WhatsApp</label>
          <input
            className={s.input}
            id={f("contato")}
            name="contato"
            maxLength={120}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="nome@exemplo.com ou (48) 99999-9999"
            onChange={(e) => onContact(e.currentTarget)}
            onBlur={(e) => checkOnBlur("contato", e.currentTarget.value)}
            {...aria("contato")}
          />
          {hint("contato")}
          {!invalid("contato") && contactKind !== "empty" && (
            <span className={`${s.small} ${s.muted}`}>{contactKind === "phone" ? "WhatsApp" : "E-mail"}</span>
          )}
        </div>
        <div className={`${s.field} ${s.bizWide}`}>
          <label className={s.bizCheck}>
            <input type="checkbox" name="consentimento" {...aria("consentimento")} />
            <span>
              Autorizo o Roteiro SC a guardar meu nome e contato só para falar sobre este cadastro. Eles nunca aparecem no site e são apagados se o cadastro for recusado ou
              em até 12 meses (<Link href="/privacidade">Privacidade</Link>).
            </span>
          </label>
          {hint("consentimento")}
        </div>
      </fieldset>

      {/* Invisible to people (and to screen readers); robots fill it. */}
      <input type="text" name="site_url" tabIndex={-1} autoComplete="off" aria-hidden className={s.bizTrap} />

      {state === "invalid" && (
        <p ref={message} className={s.warnText} role="alert">
          {INVALID}
        </p>
      )}
      {state === "failed" && (
        <div ref={message} className={s.bizFail} role="alert" tabIndex={-1}>
          <p className={s.warnText}>
            Não conseguimos receber o seu cadastro agora. Chame a gente no WhatsApp, que a gente cadastra para você, ou mande os dados para{" "}
            <a href={`mailto:${HELP_EMAIL}?subject=Cadastro%20de%20neg%C3%B3cio`}>{HELP_EMAIL}</a>.
          </p>
          <a className={`${s.btn} ${s.bizWa}`} href={HELP_WHATSAPP} target="_blank" rel="noopener noreferrer">
            Chamar no WhatsApp
          </a>
        </div>
      )}
      <button className={`${s.btn} ${s.btnBlock}`} type="submit" disabled={state === "sending"}>
        {state === "sending" ? "Enviando…" : "Enviar cadastro"}
      </button>
    </form>
  );
}
