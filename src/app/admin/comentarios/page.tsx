import { agoAt } from "@/admin/format";
import { commentItems, commentLink, radarWithoutDraft, replyItems, sendingStale, type CommentItem, type ReplyItem } from "@/admin/ig-comments";
import { requireAdmin } from "@/admin/session";
import { REPLY_MAX } from "@/social/drafts";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon } from "../icons";
import { CopyOpen } from "./CopyOpen";
import { SubmitOnce } from "./SubmitOnce";

export const dynamic = "force-dynamic";

const OK: Record<string, string> = {
  enviando: "Resposta a caminho: o GitHub envia em cerca de 1 minuto.",
  "enviando-local": "Teste local: a resposta ficou como “enviando” e nada saiu daqui.",
  feito: "Marcado como comentado.",
  descartado: "Descartado.",
  ignorado: "Tirado da fila do Claude. O comentário continua no Instagram.",
};
const ERRO: Record<string, string> = {
  fechado: "Esse rascunho já está saindo, ou foi marcado ou descartado. Nada foi enviado de novo.",
  github: "O GitHub recusou o envio. Tente de novo em instantes.",
};

const SOURCE = (c: CommentItem) =>
  c.source === "perfil"
    ? `Fora da curva em @${c.owner}${c.score ? ` · ${c.score.toLocaleString("pt-BR")}× a média do perfil` : ""}`
    : c.source === "hashtag"
      ? `Em alta em #${c.tag}`
      : "Marcou o @roteiro_sc";
const num = (n: number | null) => (n === null ? null : n.toLocaleString("pt-BR"));

type Query = { ok?: string; erro?: string };

export default async function Comentarios({ searchParams }: { searchParams: Promise<Query> }) {
  const env = await requireAdmin();
  const { ok, erro } = await searchParams;
  const now = new Date();
  const [replies, comments, waitingRadar] = env.DB ? await Promise.all([replyItems(env.DB), commentItems(env.DB), radarWithoutDraft(env.DB)]) : [[], [], 0];
  const waitingReplies = replies.filter((r) => r.draft_id === null).length;
  const waiting = waitingReplies + waitingRadar;

  return (
    <>
      <AdminHeader current="comentarios" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="send" size={24} /> Comentários do Instagram
        </h1>
        <nav className="adm-filter" aria-label="Ir para">
          <a href="#responder">
            <Icon name="message" size={16} /> Responder ({replies.length})
          </a>
          <a href="#comentar">
            <Icon name="external" size={16} /> Comentar ({comments.length})
          </a>
        </nav>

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
        {waiting > 0 && (
          <p className="adm-meta">
            <Icon name="hourglass" size={14} /> {waiting === 1 ? "1 item espera" : `${waiting} itens esperam`} o rascunho do Claude: diga <code>atende o radar</code> no Claude Code.
          </p>
        )}

        <section className="adm-card" id="responder">
          <H2 icon="message">Responder nos nossos posts</H2>
          <p className="adm-meta">Comentários sem resposta nossa. Você revisa e toca em Enviar: o Roteiro SC posta por você, em cerca de 1 minuto.</p>
          {!replies.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum comentário esperando resposta.
            </p>
          ) : (
            <ul className="adm-ig-list">
              {replies.map((r) => (
                <Reply key={r.comment_id} r={r} now={now} />
              ))}
            </ul>
          )}
        </section>

        <section className="adm-card" id="comentar">
          <H2 icon="external">Comentar em posts do nicho</H2>
          <p className="adm-meta">Manual: o Instagram não deixa postar em conta alheia pela API. Copie, cole no app e marque aqui. Vale mais nas primeiras horas do post.</p>
          {!comments.length ? (
            <p className="adm-empty">
              <Icon name="inbox" size={20} /> Nenhum rascunho para comentar.
            </p>
          ) : (
            <ul className="adm-ig-list">
              {comments.map((c) => (
                <Comment key={c.draft_id} c={c} now={now} />
              ))}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}

function Reply({ r, now }: { r: ReplyItem; now: Date }) {
  const stale = r.status === "enviando" && sendingStale(r.updated_at, now);
  const sending = r.status === "enviando" && !stale;
  const rows = Math.min(4, Math.max(2, Math.ceil((r.body ?? "").length / 38)));
  const link = commentLink(r.media_permalink, r.comment_id);
  return (
    <li>
      <p className="adm-meta">
        {agoAt(r.commented_at, now)} ·{" "}
        {r.media_permalink ? (
          <a href={r.media_permalink} target="_blank" rel="noopener noreferrer" >
            {r.media_caption ? `No post “${r.media_caption.slice(0, 60)}${r.media_caption.length > 60 ? "…" : ""}”` : "No nosso post"}
            <span className="adm-sr"> (abre o Instagram)</span>
          </a>
        ) : (
          "No nosso post"
        )}
      </p>
      <p className="adm-ig-label">Comentaram:</p>
      <blockquote className="adm-quote">{r.text}</blockquote>
      {r.draft_id === null ? (
        <form className="adm-ig-form" method="post" action="/admin/acoes/comentario">
          <p className="adm-meta adm-with-ic">
            <Icon name="hourglass" size={14} /> Esperando o rascunho do Claude.
          </p>
          <input type="hidden" name="comentario" value={r.comment_id} />
          <button className="adm-link adm-ig-discard" type="submit" name="acao" value="ignorar">
            Tirar da fila do Claude
          </button>
        </form>
      ) : sending ? (
        <p className="adm-msg" data-k="info" role="status">
          Enviando “{r.body}”. Pode sair da página: sai em cerca de 1 minuto.
        </p>
      ) : (
        <form className="adm-form adm-ig-form" method="post" action="/admin/acoes/comentario">
          <input type="hidden" name="id" value={r.draft_id} />
          {r.status === "falhou" && (
            <p className="adm-msg adm-with-ic" data-k="erro" role="alert">
              <Icon name="alert" size={16} /> Não saiu: {r.error ?? "erro desconhecido"}. Toque em Tentar de novo.
            </p>
          )}
          {stale && (
            <p className="adm-msg adm-with-ic" data-k="erro" role="alert">
              <Icon name="alert" size={16} /> O envio parou há mais de 30 minutos. Pode enviar de novo: se já tiver saído, não duplica.
            </p>
          )}
          <label className="adm-ig-label" htmlFor={`t${r.draft_id}`}>
            Sua resposta:
          </label>
          <textarea id={`t${r.draft_id}`} name="texto" defaultValue={r.body ?? ""} maxLength={REPLY_MAX} required minLength={2} rows={rows} />
          {link && (
            <>
              <CopyOpen
                href={link}
                from={`t${r.draft_id}`}
                label="Copiar e responder no Instagram"
                hint="Copiado: toque em Responder no comentário (o @ da pessoa entra sozinho) e cole."
              />
              <button className="adm-btn adm-quiet" type="submit" name="acao" value="feito" formNoValidate>
                <Icon name="check" size={18} /> Já respondi no app
              </button>
            </>
          )}
          <SubmitOnce value="enviar" busy="Enviando…">
            <Icon name="send" size={18} /> {r.status === "falhou" || stale ? "Tentar de novo" : "Enviar sem marcar"}
          </SubmitOnce>
          <button className="adm-link adm-ig-discard" type="submit" name="acao" value="descartar" formNoValidate>
            Descartar este comentário
          </button>
        </form>
      )}
    </li>
  );
}

function Comment({ c, now }: { c: CommentItem; now: Date }) {
  const likes = num(c.likes);
  const comments = num(c.comments);
  return (
    <li>
      <p className="adm-ig-source">
        <strong>{SOURCE(c)}</strong>
        <span className="adm-meta">
          {c.media_type === "REELS" ? "Reel" : c.media_type === "CAROUSEL_ALBUM" ? "Carrossel" : "Post"} · {agoAt(c.posted_at, now)}
          {likes !== null && (
            <>
              {" · "}
              <span className="adm-with-ic">
                <Icon name="heart" size={13} /> {likes}
                <span className="adm-sr"> curtidas</span>
              </span>
            </>
          )}
          {comments !== null && (
            <>
              {" · "}
              <span className="adm-with-ic">
                <Icon name="message" size={13} /> {comments}
                <span className="adm-sr"> comentários</span>
              </span>
            </>
          )}
        </span>
      </p>
      {c.caption && <p className="adm-ig-caption">{c.caption}</p>}
      {c.note && <p className="adm-meta">Por quê: {c.note}</p>}
      <p className="adm-ig-label">Seu comentário:</p>
      <p className="adm-ig-draft">{c.body}</p>
      <CopyOpen text={c.body} href={c.permalink} />
      <form className="adm-ig-form" method="post" action="/admin/acoes/comentario">
        <input type="hidden" name="id" value={c.draft_id} />
        <button className="adm-btn adm-quiet" type="submit" name="acao" value="feito">
          <Icon name="check" size={18} /> Já comentei no app
        </button>
        <button className="adm-link adm-ig-discard" type="submit" name="acao" value="descartar">
          Descartar
        </button>
      </form>
    </li>
  );
}
