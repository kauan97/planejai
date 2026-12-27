import { agoAt } from "@/admin/format";
import { BUSINESS_STATUSES, contactHref, countBusiness, listBusiness, type BusinessRow, type BusinessStatus } from "@/admin/business";
import { requireAdmin } from "@/admin/session";
import { DESTINATIONS } from "@/data/destinations";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon } from "../icons";
import { tourOptions } from "@/app/api/negocio/tours";
import { readPhotoKeys } from "@/app/api/negocio/photos";
import { mailBlocker, mailLabel } from "@/admin/business-mail";
import { internalLink } from "@/admin/business-queue";

export const dynamic = "force-dynamic";

const TIPO: Record<string, string> = { hospedagem: "Hospedagem", temporada: "Casa de temporada", restaurante: "Restaurante", bar: "Bar", passeio: "Passeio", atracao: "Atração", transfer: "Transfer", outro: "Outro" };
const FAIXA: Record<string, string> = { economico: "Econômico", conforto: "Conforto", luxo: "Luxo" };
const OFERECE: Record<string, string> = { pet: "aceita pet", criancas: "boa para crianças", acessivel: "acessível", estacionamento: "estacionamento", cafe: "café da manhã", reserva_online: "reserva online",
  cadeirinha: "cadeirinha", aeroporto: "busca no aeroporto/rodoviária", noturno: "atende à noite", grupo: "van para grupos", bagagem: "leva prancha/bike/carrinho",
  privativo: "privativo", compartilhado: "compartilhado", espera_voo: "espera voo atrasado", cartao_estrangeiro: "cartão estrangeiro",
  tambem_passeio: "também faz passeios", tambem_transfer: "também faz transfer",
  cozinha: "cozinha equipada", roupa_cama: "roupa de cama e banho", ar: "ar-condicionado nos quartos", wifi: "wi-fi", lavadora: "máquina de lavar", churrasqueira: "churrasqueira",
  piscina: "piscina privativa", piscina_condominio: "piscina do condomínio", berco: "berço ou cadeirão" };
const ACESSO: Record<string, string> = { asfalto: "rua asfaltada ou calçada", terra: "ladeira ou rua de terra", escadaria: "tem escadaria" };
const PRAIA: Record<string, string> = { "100": "até 100 m da praia", "300": "até 300 m da praia", "800": "até 800 m da praia", longe: "mais de 800 m da praia" };
/** "8 pessoas · 3 quartos · 2 banheiros · 2 vagas · mínimo 3 noites · até 300 m da praia" for a holiday house. */
function rentalLine(r: BusinessRow): string {
  const n = (v: number | null, one: string, many: string) => (v === null ? null : `${v} ${v === 1 ? one : many}`);
  return [
    n(r.capacidade, "pessoa", "pessoas"),
    r.quartos === 0 ? "sem quarto separado" : n(r.quartos, "quarto", "quartos"),
    n(r.banheiros, "banheiro", "banheiros"),
    r.vagas === null ? null : r.vagas === 0 ? "sem garagem" : n(r.vagas, "vaga", "vagas"),
    r.estadia_min === null ? null : `mínimo ${n(r.estadia_min, "noite", "noites")}`,
    r.praia ? PRAIA[r.praia] ?? r.praia : null,
    r.acesso ? ACESSO[r.acesso] ?? r.acesso : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
const LABEL: Record<BusinessStatus, string> = { novo: "Novos", aprovado: "Aprovados", recusado: "Recusados" };
const OK: Record<string, string> = {
  aprovado: "Aprovado. A sessão de automações cadastra no app em até ~30 min e avisa no sininho; o e-mail de aprovação fica com você.",
  recusado: "Recusado. O nome e o contato da pessoa e as fotos foram apagados.",
  reaberto: "Voltou para os novos.",
  "email-enviado": "E-mail enviado.",
  "email-nao-enviado": "O e-mail não saiu. O motivo está no cartão.",
  "email-indisponivel": "Este e-mail não pode sair agora (sem e-mail, já enviado ou o negócio ainda não está no app).",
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
            contato da pessoa e as fotos na hora.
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
  const photos = readPhotoKeys(r.fotos);
  const rental = r.tipo === "temporada" ? rentalLine(r) : "";
  return (
    <li id={`n${r.id}`}>
      <p className="adm-meta">
        #{r.id} · {agoAt(r.created_at, now)} · {TIPO[r.tipo] ?? r.tipo} · {cityOf(r.destino)}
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
      {rental && <p className="adm-meta">{rental}</p>}
      {photos.length > 0 && (
        <ul className="adm-biz-photos" aria-label={`${photos.length} fotos`}>
          {photos.map((k, i) => (
            <li key={k}>
              <a href={`/admin/negocios/foto?k=${encodeURIComponent(k)}`} target="_blank" rel="noopener noreferrer">
                <img src={`/admin/negocios/foto?k=${encodeURIComponent(k)}`} alt={`Foto ${i + 1} de ${r.nome}`} width={120} height={90} loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      )}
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
            {r.whatsapp_publico === 1 ? " · pode aparecer no roteiro" : r.whatsapp_publico === 0 ? " · não mostrar no roteiro" : null}
          </li>
        )}
        {r.cadastur && <li>Cadastur: {r.cadastur} (conferir na base aberta antes do selo)</li>}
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
      <ul className="adm-meta">
        <li>
          E-mail de recebido: {mailLabel(r.email_recebido, "recebido", r)}
          {r.email_recebido_at && ` · ${agoAt(r.email_recebido_at, now)}`}
        </li>
        <li>
          E-mail de aprovação: {mailLabel(r.email_aprovado, "aprovado", r)}
          {r.email_aprovado_at && ` · ${agoAt(r.email_aprovado_at, now)}`}
        </li>
      </ul>
      <form className="adm-form" method="post" action="/admin/acoes/negocio">
        <input type="hidden" name="id" value={r.id} />
        {r.roteiro_link && (
          // The itinerary the e-mail links to, opened as the test device (interno=1): never counted (24/12/2026).
          <a className="adm-secondary" href={internalLink(r.roteiro_link)} target="_blank" rel="noopener noreferrer">
            Ver no roteiro
          </a>
        )}
        {r.status === "aprovado" && !mailBlocker(r, "aprovado") && (
          <button className="adm-approve" type="submit" name="email" value="aprovado" formAction="/admin/acoes/negocio-email">
            {r.email_aprovado?.startsWith("falhou") ? "Tentar de novo o e-mail de aprovação" : "Enviar e-mail de aprovação"}
          </button>
        )}
        {r.email_recebido?.startsWith("falhou") && !mailBlocker(r, "recebido") && (
          <button className="adm-btn adm-quiet" type="submit" name="email" value="recebido" formAction="/admin/acoes/negocio-email">
            Reenviar e-mail de recebido
          </button>
        )}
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
            {photos.length ? "Recusar e apagar o contato e as fotos" : "Recusar e apagar o contato"}
          </button>
        )}
      </form>
    </li>
  );
}
