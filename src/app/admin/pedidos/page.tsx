/**
 * "Pedidos ao Claude" (docs/desenho-pedidos-claude.md): the tech lead asks for any fix from the phone, with or without
 * leave to deploy, and follows it here: when it will be read, its status, the Claude's answers and the commit.
 */
import { agoAt, when } from "@/admin/format";
import {
  BODY_MAX,
  listRequests,
  loadVigia,
  OPEN_STATUSES,
  queueHint,
  REPLY_MAX,
  STATUS_LABEL,
  STATUS_TONE,
  type RequestStatus,
  type RequestWithThread,
} from "@/admin/claude-requests";
import { requireAdmin } from "@/admin/session";
import { AdminHeader } from "../AdminHeader";
import { AutoRefresh } from "../AutoRefresh";
import { SubmitOnce } from "../comentarios/SubmitOnce";
import { H2, Icon } from "../icons";
import { Dictate } from "../Dictate";

export const dynamic = "force-dynamic";

const REPO = "https://github.com/kauan97/planejai";

const OK: Record<string, string> = {
  enviado: "Pedido na fila. Você acompanha o status aqui, e o sino avisa quando o Claude responder ou terminar.",
  respondido: "Resposta enviada: o pedido voltou para a fila do Claude.",
  cancelado: "Pedido cancelado.",
};
const ERRO: Record<string, string> = {
  texto: `Escreva o pedido (de 3 a ${BODY_MAX.toLocaleString("pt-BR")} caracteres).`,
  fechado: "Esse pedido já foi pego pelo Claude ou cancelado: nada mudou.",
};

type Query = { ok?: string; erro?: string };

export default async function Pedidos({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const { ok, erro } = await searchParams;
  const now = new Date();
  const [requests, vigia] = env.DB ? await Promise.all([listRequests(env.DB), loadVigia(env.DB)]) : [[], null];
  const hint = queueHint(now, vigia, requests);
  const needsYou = requests.filter((r) => r.status === "preciso");
  const open = requests.filter((r) => OPEN_STATUSES.includes(r.status) && r.status !== "preciso");
  const closed = requests.filter((r) => !OPEN_STATUSES.includes(r.status));

  return (
    <>
      <AdminHeader current="pedidos" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="sparkles" size={24} /> Pedidos ao Claude
        </h1>

        <p className="adm-req-online" data-tone={hint.tone}>
          <span className="adm-req-dot" aria-hidden="true" />
          <span>
            <strong>{hint.title}</strong>
            <span className="adm-meta">{hint.detail}</span>
          </span>
        </p>

        {ok && OK[ok] && (
          <p className="adm-msg" data-k="ok" role="status">
            {OK[ok]}
          </p>
        )}
        {erro && ERRO[erro] && (
          <p className="adm-msg" data-k="erro" role="alert">
            {ERRO[erro]}
          </p>
        )}

        {needsYou.length > 0 && (
          <section className="adm-card adm-req-attn" id="precisa">
            <H2 icon="alert">Precisa de você ({needsYou.length})</H2>
            <ul className="adm-req-list">
              {needsYou.map((r) => (
                <Request key={r.id} r={r} now={now} />
              ))}
            </ul>
          </section>
        )}

        <section className="adm-card" id="novo">
          <H2 icon="sparkles">Novo pedido</H2>
          <form className="adm-form" method="post" action="/admin/acoes/pedido-claude">
            <input type="hidden" name="acao" value="novo" />
            <div>
              <label htmlFor="texto">O que você precisa?</label>
              <textarea
                id="texto"
                name="texto"
                required
                minLength={3}
                maxLength={BODY_MAX}
                rows={4}
                placeholder="Diga a página ou a tela e o que está errado (pode colar o link). Ex.: no guia de onde ficar em Bombinhas, no celular, o espaço entre as fotos está grande demais."
              />
              <Dictate target="texto" />
            </div>
            <DeployToggle id="deploy-novo" explain />
            <SubmitOnce value="novo" busy="Enviando…">
              <Icon name="send" size={18} /> Enviar pedido
            </SubmitOnce>
          </form>
        </section>

        <section className="adm-card" id="abertos">
          <H2 icon="hourglass">Em aberto ({open.length})</H2>
          {open.length ? (
            <ul className="adm-req-list">
              {open.map((r) => (
                <Request key={r.id} r={r} now={now} />
              ))}
            </ul>
          ) : (
            <p className="adm-empty">Nada na fila do Claude.</p>
          )}
        </section>

        {closed.length > 0 && (
          <section className="adm-card" id="concluidos">
            <details className="adm-req-history">
              <summary>
                <Icon name="check" size={18} /> Concluídos ({closed.length})
              </summary>
              <ul className="adm-req-list">
                {closed.map((r) => (
                  <Request key={r.id} r={r} now={now} />
                ))}
              </ul>
              <p className="adm-meta">Somem daqui depois de 90 dias.</p>
            </details>
          </section>
        )}

        <AutoRefresh seconds={60} live={requests.some((r) => OPEN_STATUSES.includes(r.status))} />
      </main>
    </>
  );
}

function DeployToggle({ id, checked = false, explain = false }: { id: string; checked?: boolean; explain?: boolean }) {
  return (
    <label className="adm-req-toggle" htmlFor={id}>
      <input type="checkbox" id={id} name="deploy" value="1" defaultChecked={checked} />
      <span>
        <strong>Pode publicar em produção</strong>
        {explain && <small>Sem marcar, o Claude deixa pronto e pede o seu ok aqui.</small>}
      </span>
    </label>
  );
}

/** Fila → Lido → Fazendo → Pronto: where the request stands, at a glance (the badge says the exact status). */
const STEPS: { label: string; reached: RequestStatus[] }[] = [
  { label: "Fila", reached: ["fila", "lido", "andamento", "preciso", "feito", "publicado"] },
  { label: "Lido", reached: ["lido", "andamento", "preciso", "feito", "publicado"] },
  { label: "Fazendo", reached: ["andamento", "preciso", "feito", "publicado"] },
  { label: "Pronto", reached: ["feito", "publicado"] },
];

function Steps({ r }: { r: RequestWithThread }) {
  if (r.status === "cancelado" || r.status === "recusado") return null;
  return (
    <ol className="adm-req-steps" aria-label="Andamento">
      {STEPS.map((s) => {
        const done = s.reached.includes(r.status);
        return (
          <li key={s.label} data-done={done || undefined}>
            <span aria-hidden="true">{done ? <Icon name="check" size={12} /> : null}</span>
            {s.label}
            {!done && <span className="adm-sr"> (ainda não)</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Request({ r, now }: { r: RequestWithThread; now: Date }) {
  const canReply = r.status !== "cancelado";
  const asks = r.status === "preciso";
  return (
    <li id={`p${r.id}`} className="adm-req">
      <p className="adm-status-line">
        <span className="adm-status" data-tone={STATUS_TONE[r.status]}>
          {STATUS_LABEL[r.status]}
        </span>
        <span className="adm-meta">
          #{r.id} · {agoAt(r.created_at, now)}
        </span>
        {r.deploy && OPEN_STATUSES.includes(r.status) ? <span className="adm-chip">pode publicar</span> : null}
      </p>
      <p className="adm-req-body">{r.body}</p>
      <Steps r={r} />
      {(r.done_at || r.commit_sha) && r.status !== "cancelado" && (
        <p className="adm-meta adm-req-times">
          {r.done_at && <>Concluído {when(r.done_at)}</>}
          {r.commit_sha && (
            <>
              {" · "}
              <a href={`${REPO}/commit/${r.commit_sha}`} target="_blank" rel="noopener noreferrer">
                commit {r.commit_sha.slice(0, 7)}
                <span className="adm-sr"> (abre o GitHub)</span>
              </a>
            </>
          )}
        </p>
      )}

      {r.messages.length > 0 && (
        <ol className="adm-timeline adm-req-thread" aria-label="Conversa">
          {r.messages.map((m) => (
            <li key={m.id}>
              <span className="adm-avatar" data-a={m.author === "claude" ? "claude" : "voce"} aria-hidden="true">
                {m.author === "claude" ? "C" : "V"}
              </span>
              <div className="adm-tl-body">
                <p className="adm-tl-head">
                  <strong>{m.author === "claude" ? "Claude" : "Você"}</strong>
                  <span className="adm-meta">{when(m.created_at)}</span>
                </p>
                <p className="adm-req-msg">{m.body}</p>
              </div>
            </li>
          ))}
        </ol>
      )}

      {asks ? (
        <form className="adm-form adm-req-answer" method="post" action="/admin/acoes/pedido-claude">
          <input type="hidden" name="id" value={r.id} />
          <label htmlFor={`r${r.id}`}>Sua resposta</label>
          <textarea id={`r${r.id}`} name="texto" required maxLength={REPLY_MAX} rows={3} />
          <Dictate target={`r${r.id}`} />
          <DeployToggle id={`deploy-${r.id}`} checked={r.deploy === 1} />
          <SubmitOnce value="responder" busy="Enviando…">
            <Icon name="send" size={18} /> Enviar ao Claude
          </SubmitOnce>
        </form>
      ) : (
        <div className="adm-req-actions">
          {canReply && (
            <details className="adm-req-reply">
              <summary>
                <Icon name="message" size={16} /> {r.status === "fila" ? "Acrescentar algo" : "Comentar ou pedir ajuste"}
              </summary>
              <form className="adm-form" method="post" action="/admin/acoes/pedido-claude">
                <input type="hidden" name="id" value={r.id} />
                <label className="adm-sr" htmlFor={`r${r.id}`}>
                  Mensagem para o pedido #{r.id}
                </label>
                <textarea id={`r${r.id}`} name="texto" required maxLength={REPLY_MAX} rows={3} placeholder="Ex.: ficou bom, mas faltou o mesmo ajuste no guia de BC" />
                <Dictate target={`r${r.id}`} />
                <DeployToggle id={`deploy-${r.id}`} checked={r.deploy === 1} />
                <button className="adm-secondary" type="submit" name="acao" value="responder">
                  <Icon name="send" size={18} /> Enviar ao Claude
                </button>
              </form>
            </details>
          )}
          {r.status === "fila" && (
            <details className="adm-req-cancel">
              <summary>
                <Icon name="x" size={16} /> Cancelar
              </summary>
              <form method="post" action="/admin/acoes/pedido-claude">
                <input type="hidden" name="id" value={r.id} />
                <button className="adm-btn adm-warn" type="submit" name="acao" value="cancelar">
                  Sim, cancelar o pedido #{r.id}
                </button>
              </form>
            </details>
          )}
        </div>
      )}
    </li>
  );
}
