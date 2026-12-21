import { ago } from "@/admin/format";
import { BUSINESS_STATUSES, contactHref, countBusiness, listBusiness, type BusinessRow, type BusinessStatus } from "@/admin/business";
import { requireAdmin } from "@/admin/session";
import { DESTINATIONS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon } from "../icons";
import { tourOptions } from "@/app/api/negocio/tours";

export const dynamic = "force-dynamic";

const TIPO: Record<string, string> = { hospedagem: "Hospedagem", restaurante: "Restaurante", bar: "Bar", passeio: "Passeio", atracao: "Atração", transfer: "Transfer", outro: "Outro" };
const FAIXA: Record<string, string> = { economico: "Econômico", conforto: "Conforto", luxo: "Luxo" };
const OFERECE: Record<string, string> = { pet: "aceita pet", criancas: "boa para crianças", acessivel: "acessível", estacionamento: "estacionamento", cafe: "café da manhã", reserva_online: "reserva online",
  cadeirinha: "cadeirinha", aeroporto: "busca no aeroporto/rodoviária", noturno: "atende à noite", grupo: "van para grupos", bagagem: "leva prancha/bike/carrinho",
  privativo: "privativo", compartilhado: "compartilhado", espera_voo: "espera voo atrasado", cartao_estrangeiro: "cartão estrangeiro",
  tambem_passeio: "também faz passeios", tambem_transfer: "também faz transfer" };
const LABEL: Record<BusinessStatus, string> = { novo: "Novos", aprovado: "Aprovados", recusado: "Recusados" };
const OK: Record<string, string> = {
  aprovado: "Aprovado. Para entrar no app, diga “cadastra os negócios aprovados” no Claude Code.",
  recusado: "Recusado. O nome e o contato da pessoa foram apagados.",
  reaberto: "Voltou para os novos.",
};
const cityOf = (id: string) => (id in DESTINATIONS ? DESTINATIONS[id as keyof typeof DESTINATIONS].name : id);

type Query = { ok?: string; ver?: string };

export default async function Negocios({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const { ok, ver } = await searchParams;
  const status = (BUSINESS_STATUSES as readonly string[]).includes(ver ?? "") ? (ver as BusinessStatus) : "novo";
  const now = new Date();
  const [rows, counts] = env.DB ? await Promise.all([listBusiness(env.DB, status), countBusiness(env.DB)]) : [[], { novo: 0, aprovado: 0, recusado: 0 }];

  return (
    <>
      <AdminHeader current="negocios" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="store" size={24} /> Negócios cadastrados
        </h1>
        <nav className="adm-filter" aria-label="Filtrar">
          {BUSINESS_STATUSES.map((st) => (
            <a key={st} href={`/admin/negocios?ver=${st}`} aria-current={st === status ? "page" : undefined}>
              {LABEL[st]} ({counts[st]})
            </a>
          ))}
        </nav>
        {ok && OK[ok] && (
          <p className="adm-msg" data-k="ok" role="status">
            {OK[ok]}
          </p>
        )}
        <section className="adm-card">
          <H2 icon="store">{LABEL[status]}</H2>
          <p className="adm-meta">
            Aprovar não publica nada: o Claude confere se o lugar existe, passa os dados para o app com a fonte “informado pelo estabelecimento” e dá o selo. Recusar apaga o
            contato da pessoa na hora.
          </p>
          {!rows.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum cadastro aqui.
            </p>
          ) : (
            <ul className="adm-ig-list">
              {rows.map((r) => (
                <Business key={r.id} r={r} now={now} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

function Business({ r, now }: { r: BusinessRow; now: Date }) {
  const offers = (r.oferece ?? "").split(",").filter(Boolean).map((o) => OFERECE[o] ?? o);
  return (
    <li id={`n${r.id}`}>
      <p className="adm-meta">
        #{r.id} · {ago(r.created_at, now)} · {TIPO[r.tipo] ?? r.tipo} · {cityOf(r.destino)}
        {r.faixa && ` · ${FAIXA[r.faixa] ?? r.faixa}`}
      </p>
      <p>
        <strong>{r.nome}</strong>
        <br />
        {r.endereco}, {r.numero === "s/n" ? "s/n" : `nº ${r.numero}`}
        {r.complemento && ` (${r.complemento})`} · CEP {r.cep.slice(0, 5)}-{r.cep.slice(5)} ·{" "}
        <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${r.endereco}, ${r.numero}, ${r.cep}`)}`} target="_blank" rel="noopener noreferrer">
          ver no mapa
        </a>
      </p>
      {r.descricao && <blockquote className="adm-quote">{r.descricao}</blockquote>}
      <ul className="adm-meta">
        {r.rotas && <li>Rotas: {r.rotas}</li>}
        {r.passeios && <li>Passeios do app: {r.passeios.split(",").map((id) => tourOptions(r.destino).find((t) => t.id === id)?.name ?? id).join(", ")}</li>}
        {r.passeios_outros && <li>Outros passeios (curadoria): {r.passeios_outros}</li>}
        {r.horarios && <li>Horários: {r.horarios}</li>}
        {offers.length > 0 && <li>Oferece: {offers.join(", ")}</li>}
        {r.site && <li>Site ou Instagram: {r.site}</li>}
        {r.booking_url && (
          <li>
            <a href={r.booking_url} target="_blank" rel="noopener noreferrer">
              Anúncio no Booking
            </a>
          </li>
        )}
        {r.airbnb_url && (
          <li>
            <a href={r.airbnb_url} target="_blank" rel="noopener noreferrer">
              Anúncio no Airbnb
            </a>
          </li>
        )}
        {r.whatsapp && (
          <li>
            WhatsApp do negócio:{" "}
            <a href={contactHref(r.whatsapp)} target="_blank" rel="noopener noreferrer">
              {r.whatsapp}
            </a>
          </li>
        )}
        <li>
          Responsável:{" "}
          {r.contato ? (
            <>
              {r.contato_nome} ·{" "}
              <a href={contactHref(r.contato)} target="_blank" rel="noopener noreferrer">
                {r.contato}
              </a>
            </>
          ) : (
            "contato apagado"
          )}
        </li>
      </ul>
      <form className="adm-form" method="post" action="/admin/acoes/negocio">
        <input type="hidden" name="id" value={r.id} />
        {r.status === "novo" && (
          <button className="adm-approve" type="submit" name="acao" value="aprovar">
            <Icon name="check" size={16} /> Aprovar
          </button>
        )}
        {r.status === "aprovado" && (
          <button className="adm-btn adm-quiet" type="submit" name="acao" value="reabrir">
            Voltar para novos
          </button>
        )}
        {r.status !== "recusado" && (
          <button className="adm-link adm-ig-discard" type="submit" name="acao" value="recusar">
            Recusar e apagar o contato
          </button>
        )}
      </form>
    </li>
  );
}
