import { notFound } from "next/navigation";
import { approvalBlocker, deletionBlocker, REQUEST_BODY_MAX, requestTargets, SCHEDULE_MAX_DAYS, scriptApprovalBlocker, unapprovalBlocker } from "@/admin/actions";
import { hashtagCount, postTitle, toBrtInput, TYPE_LABEL, when } from "@/admin/format";
import { decisionRuns, type DecisionRun } from "@/admin/github";
import { previewOf, type Preview } from "@/admin/preview";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { requireAdmin } from "@/admin/session";
import { displayStatus, publishWindow } from "@/admin/status";
import { activityFor, markPostSeen, recentDecision } from "@/admin/store";
import { buildTimeline } from "@/admin/timeline";
import { isVideoFile, TARGET_LABELS, targetNames, targetOf, type ReelScript, type SocialPost, type TargetName } from "@/social/schema";
import { AdminHeader } from "../../AdminHeader";
import { Dictate } from "../../Dictate";
import { H2, Icon } from "../../icons";
import { Timeline } from "../../Timeline";

export const dynamic = "force-dynamic";

const OK: Record<string, string> = {
  pedido: 'Pedido salvo. O Claude atende na próxima sessão ("atende o painel" ou a rodada do /loop).',
  aprovado: "Aprovado. Em cerca de um minuto ele entra na fila de publicação.",
  "aprovado-agora": "Aprovado para agora. O GitHub aprova e já chama o publicador: deve sair em 2 a 5 minutos.",
  reagendado: "Horário mudado. Em cerca de um minuto a fila passa a mostrar o horário novo.",
  "reagendado-local": "Teste local: horário novo registrado no histórico. Em produção, o GitHub mudaria o post.json.",
  "mesmo-horario": "Esse já é o horário marcado: nada mudou.",
  "aprovado-local": "Teste local: aprovação registrada no histórico. Em produção, o GitHub colocaria o post na fila.",
  roteiro: "Roteiro e imagens aprovados. O Claude faz a versão final com a voz do Gemini e ela já entra na fila de publicação.",
  "roteiro-local": "Teste local: aprovação do roteiro registrada no histórico. Em produção, o GitHub passaria o post para a versão final.",
  voltou: "Pedido enviado: em cerca de um minuto o post sai da fila e volta para revisão.",
  "voltou-local": "Teste local: registrado no histórico. Em produção, o GitHub tiraria o post da fila.",
  "excluido-local": "Teste local: nada foi apagado. Em produção, o GitHub apagaria o post e a mídia.",
};
const ERRO: Record<string, string> = {
  post: "Não achei esse post, ou ele não aceita mais pedidos.",
  pedido: "Escolha onde e escreva o pedido (de 3 a 2.000 caracteres).",
  aprovar: "Não deu para aprovar: recarregue a página e veja o motivo.",
  roteiro: "Não deu para aprovar o roteiro: recarregue a página e veja o motivo.",
  reagendar: "Não deu para mudar o horário: o post já saiu ou não está na fila. Recarregue a página.",
  horario: `Horário inválido: escolha um horário a partir de agora e até ${SCHEDULE_MAX_DAYS} dias, ou marque "Publicar agora".`,
  voltar: "Não deu para tirar da fila: o post já saiu ou não está na fila. Recarregue a página.",
  excluir: "Não deu para excluir: o post já saiu ou mudou de revisão. Recarregue a página.",
  github: "O GitHub recusou o pedido. Tente de novo; se repetir, confira o token ADMIN_GITHUB_TOKEN.",
};

/** The same reel on another network: its own text and outcome, approved together with the Instagram post. */
function TargetCard({ post, name }: { post: SocialPost; name: TargetName }) {
  const target = targetOf(post, name);
  if (!target) return null;
  return (
    <section className="adm-card">
      <H2 icon="play">{TARGET_LABELS[name]}</H2>
      <p className="adm-caption">
        <strong>{target.title}</strong>
      </p>
      <p className="adm-caption">{target.description}</p>
      <p className="adm-meta">
        {target.status === "publicado" && target.publishedAt ? (
          <>
            Publicado {when(target.publishedAt)}
            {target.permalink && (
              <>
                {" · "}
                <a href={target.permalink} target="_blank" rel="noopener">
                  ver no {TARGET_LABELS[name]}
                </a>
              </>
            )}
          </>
        ) : target.status === "erro" ? (
          `Não saiu: ${target.error}`
        ) : target.publishAt ? (
          `Sai ${when(target.publishAt)}, na fila das outras redes. O Instagram segue o horário dele.`
        ) : (
          "Sai junto com o Instagram. Um não segura o outro."
        )}
      </p>
    </section>
  );
}

/** The first review of an automatic reel: what the voice says, the photos and where every fact comes from. */
function ScriptCard({ script }: { script: ReelScript }) {
  return (
    <section className="adm-card">
      <H2 icon="message">Roteiro da voz</H2>
      <ol className="adm-script">
        {script.lines.map((l) => (
          <li key={l.id}>{l.text}</li>
        ))}
      </ol>
      {script.images.length > 0 && (
        <>
          <h2 className="adm-h2-gap">Imagens</h2>
          <ul className="adm-script">
            {script.images.map((i) => (
              <li key={i.label}>
                {i.label} <span className="adm-meta">· {i.credit}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="adm-h2-gap">Fontes</h2>
      <ul className="adm-script">
        {script.sources.map((src) => (
          <li key={src.url}>
            <a href={src.url} target="_blank" rel="noopener">
              {src.label}
            </a>{" "}
            <span className="adm-meta">· {src.date.split("-").reverse().join("/")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Date and time field of the approve and "Mudar horário" dialogs (Brasília time, src/admin/actions.ts readSchedule). */
function ScheduleForm({ action, popover, post, now, submit }: { action: string; popover: string; post: SocialPost; now: Date; submit: string }) {
  const late = Date.parse(post.publishAt) < now.getTime();
  const help = `${popover}-help`;
  // noValidate: with "Publicar agora" ticked the field does not matter; the server checks it (readSchedule).
  return (
    <form method="post" action={action} className="adm-schedule-form" noValidate>
      <input type="hidden" name="id" value={post.id} />
      <input type="hidden" name="revision" value={post.revision} />
      <label className="adm-schedule">
        <span>Publicar em (Brasília)</span>
        <input
          type="datetime-local"
          name="quando"
          required
          aria-describedby={help}
          step={60}
          defaultValue={toBrtInput(late ? now : post.publishAt)}
          min={toBrtInput(now)}
          max={toBrtInput(new Date(now.getTime() + SCHEDULE_MAX_DAYS * 86_400_000))}
        />
      </label>
      <label className="adm-now-check">
        <input type="checkbox" name="agora" value="1" />
        <span>
          <strong>Publicar agora</strong>, sem esperar o horário
        </span>
      </label>
      <p className="adm-meta" id={help}>
        Sai na próxima rodada do publicador (das 11h45 às 12h45 e das 17h45 às 18h45), com até ~30 min de atraso. Até lá, dá para tirar da fila.
      </p>
      <div className="adm-confirm-actions">
        <button className="adm-btn adm-approve" type="submit">
          {submit}
        </button>
        <button className="adm-btn adm-secondary" type="button" popoverTarget={popover} popoverTargetAction="hide">
          Cancelar
        </button>
      </div>
    </form>
  );
}

const STEPS = ["Revisão", "Fila", "Publicado"];

const RUN_TEXT: Record<DecisionRun["state"], string> = {
  andamento: "em andamento",
  ok: "concluída",
  falhou: "falhou",
};

function Media({ post, preview }: { post: SocialPost; preview: Preview }) {
  if (post.mediaRemovedAt) {
    return (
      <p className="adm-empty">
        A mídia saiu do GitHub depois da publicação.{" "}
        {post.permalink && (
          <a href={post.permalink} target="_blank" rel="noopener">
            Ver no Instagram
          </a>
        )}
      </p>
    );
  }
  if (post.type === "reel") {
    if (!preview.video) return <p className="adm-empty">Sem mídia ainda: o Claude precisa rodar social stage.</p>;
    return (
      <>
        <video className="adm-video" src={preview.video} poster={preview.cover} controls playsInline preload="metadata" />
        {preview.cover && (
          <details className="adm-details">
            <summary>Ver a capa</summary>
            <img src={preview.cover} alt="Capa do reel" className="adm-cover" />
          </details>
        )}
      </>
    );
  }
  if (!preview.images.length) return <p className="adm-empty">Sem mídia ainda: o Claude precisa rodar social stage.</p>;
  return (
    <>
      <div className="adm-slides" tabIndex={0} aria-label="Slides: deslize para o lado">
        {preview.images.map((src, i) => (
          <figure key={src} id={`slide-${i + 1}`}>
            <img src={src} alt={`Slide ${i + 1}`} loading={i ? "lazy" : "eager"} />
            {preview.images.length > 1 && (
              <figcaption>
                {i + 1}/{preview.images.length}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      {preview.images.length > 1 && <p className="adm-meta adm-center">← deslize: {preview.images.length} slides →</p>}
    </>
  );
}

export default async function PostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string; rev?: string }> }) {
  const env = await requireAdmin();
  const { id } = await params;
  const { ok, erro, rev } = await searchParams;
  const item = (await loadQueue(env)).find((i) => i.id === id);
  if (!item) notFound();
  const post = item.post;
  const now = new Date();
  const db = env.DB;
  const local = localQueueRoot(env) !== null;
  const activity = post && db ? await activityFor(db, id).catch(() => []) : [];
  const decision = post && db ? await recentDecision(db, id, now).catch(() => null) : null;
  // Opening the post is reading its notifications.
  if (db) await markPostSeen(db, id, now).catch(() => undefined);
  const openReqs = activity.filter((a) => a.kind === "alteracao" && !a.resolved_at).length;

  if (!post) {
    return (
      <>
        <AdminHeader current="instagram" />
        <main className="adm-main">
          <a href="/admin" className="adm-back">
            <Icon name="chevronLeft" size={18} /> Fila
          </a>
          <h1 className="adm-h1">{id}</h1>
          <p className="adm-msg" data-k="erro">
            {item.problem}
          </p>
        </main>
      </>
    );
  }

  // The result of the last approve / back tap (aprovar-social.yml), when there was one in the last 2 hours.
  const lastTap = [...activity].reverse().find((a) => a.kind === "aprovacao" || a.kind === "desaprovacao");
  let run: DecisionRun | undefined;
  if (lastTap && !local && env.ADMIN_GITHUB_TOKEN && now.getTime() - Date.parse(lastTap.created_at) < 2 * 3600_000) {
    run = (await decisionRuns(fetch, env.ADMIN_GITHUB_TOKEN).catch(() => [])).find((r) => r.id === id && r.revision === lastTap.revision && Date.parse(r.createdAt) >= Date.parse(lastTap.created_at) - 60_000);
  }

  const preview = previewOf(post, local);
  const status = displayStatus(post, decision, openReqs);
  const blocker = approvalBlocker(post, post.revision);
  const pendingDecision = status.tone === "andamento";
  const canApprove = post.status === "pendente" && !blocker && !pendingDecision;
  const canApproveScript = post.phase === "roteiro" && !scriptApprovalBlocker(post, post.revision) && !pendingDecision;
  const canGoBack = post.status === "aprovado" && !unapprovalBlocker(post, post.revision) && !pendingDecision;
  const canRequest = post.status === "pendente" || post.status === "aprovado";
  const canDelete = !deletionBlocker(post, post.revision) && !pendingDecision;
  const win = post.status === "aprovado" || post.status === "pendente" ? publishWindow(post, now) : undefined;
  const late = Date.parse(post.publishAt) < now.getTime();
  const fmtHour = (d: Date) =>
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);

  return (
    <>
      <AdminHeader current="instagram" />
      <main className="adm-main" data-bar={canApprove || canApproveScript || canGoBack || canRequest ? "true" : undefined}>
        <a href="/admin" className="adm-back">
          <Icon name="chevronLeft" size={18} /> Fila
        </a>
        <h1 className="adm-h1">{postTitle(post)}</h1>
        <p className="adm-slug">
          {TYPE_LABEL[post.type]} · {id} · revisão {post.revision} · rótulo de IA {post.aiLabel ? "ligado" : "desligado"}
        </p>
        <p className="adm-status-line">
          <span className="adm-status" data-tone={status.tone}>
            {status.label}
          </span>
        </p>
        <ol className="adm-steps" aria-label="Etapas">
          {STEPS.map((s, i) => (
            <li key={s} data-state={i < status.step || status.tone === "ok" ? "done" : i === status.step ? "now" : undefined}>
              {s}
            </li>
          ))}
        </ol>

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
        {run && (
          <p className="adm-msg" data-k={run.state === "falhou" ? "erro" : run.state === "ok" ? "ok" : "info"}>
            GitHub: {run.acao === "voltar" ? "volta para revisão" : run.acao === "reagendar" ? "mudança de horário" : run.acao === "roteiro" ? "aprovação do roteiro" : run.acao === "excluir" ? "exclusão" : "aprovação"} {RUN_TEXT[run.state]}
            {run.state === "falhou" && " (a revisão pode ter mudado, ou o post já tinha saído)"}.{" "}
            <a href={run.url} target="_blank" rel="noopener">
              Ver execução
            </a>
          </p>
        )}
        {post.status === "pendente" && blocker && !post.phase?.startsWith("roteiro") && !pendingDecision && (
          <p className="adm-msg" data-k="info">
            Ainda não dá para aprovar: {blocker}.
          </p>
        )}
        {post.error && (
          <p className="adm-msg" data-k="erro">
            Erro na publicação: {post.error}
          </p>
        )}
        {openReqs > 0 && (
          <p className="adm-msg" data-k="info">
            {openReqs === 1 ? "1 pedido aberto" : `${openReqs} pedidos abertos`}, com o Claude. <a href="#historico">Ver</a>
          </p>
        )}

        {(post.publishedAt || win) && (
          <section className="adm-card adm-when">
            {post.publishedAt ? (
              <p>
                <strong>Publicado {when(post.publishedAt)}</strong>
                {post.permalink && (
                  <>
                    {" · "}
                    <a href={post.permalink} target="_blank" rel="noopener">
                      ver no Instagram
                    </a>
                  </>
                )}
              </p>
            ) : win ? (
              <>
                <details>
                  <summary>
                    <strong>{post.status === "aprovado" ? "Sai" : "Se aprovar, sai"}</strong> {when(win.from.toISOString())}
                    {late ? " (o horário marcado já passou: próxima rodada)" : ""}
                  </summary>
                  <p className="adm-meta">
                    Horário marcado: {when(post.publishAt)}. O publicador só roda das 11h45 às 12h45 e das 17h45 às 18h45 e pode atrasar: deve sair até ~{fmtHour(win.to)}. Só a revisão aprovada é publicada.
                  </p>
                </details>
                {canGoBack && (
                  <button className="adm-btn adm-secondary adm-when-btn" type="button" popoverTarget="adm-confirm-horario">
                    Mudar horário
                  </button>
                )}
              </>
            ) : null}
          </section>
        )}

        <section className="adm-card" aria-label="Mídia">
          <Media post={post} preview={preview} />
          {post.phase === "roteiro" && <p className="adm-meta">Rascunho com a voz grátis. A versão final sai com a voz do Gemini, com as mesmas falas e imagens.</p>}
        </section>

        {post.script && <ScriptCard script={post.script} />}

        <section className="adm-card">
          <H2 icon="message">Legenda</H2>
          <p className="adm-caption">{post.caption}</p>
          <p className="adm-meta">
            {post.caption.length} de 2.200 caracteres · {hashtagCount(post.caption)} hashtags
          </p>
          {post.firstComment && (
            <>
              <h2 className="adm-h2-gap">1º comentário</h2>
              <p className="adm-caption">{post.firstComment}</p>
              <p className="adm-meta">Fixe à mão no app depois de publicado.</p>
            </>
          )}
        </section>

        {targetNames(post).map((name) => (
          <TargetCard key={name} post={post} name={name} />
        ))}
        {preview.neutral && !post.mediaRemovedAt && (
          <section className="adm-card">
            <H2 icon="play">Vídeo para as outras redes</H2>
            <video className="adm-story" src={preview.neutral} controls playsInline preload="metadata" />
          </section>
        )}

        {post.stories?.length ? (
          <section className="adm-card">
            <H2 icon="play">Stories</H2>
            <div className="adm-stories">
              {post.stories.map((st, i) => (
                <figure key={i}>
                  {preview.stories[i] && !post.mediaRemovedAt ? (
                    isVideoFile(st.file) ? (
                      <video className="adm-story" src={preview.stories[i]} controls playsInline preload="metadata" />
                    ) : (
                      <img className="adm-story" src={preview.stories[i]} alt={`Story ${i + 1}`} loading="lazy" />
                    )
                  ) : null}
                  <figcaption className="adm-meta">
                    Story {i + 1}: {Math.round(st.delayMinutes / 6) / 10} h depois do post{st.status ? ` · ${st.status}` : ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        ) : null}

        {canRequest && (
          <section className="adm-card" id="pedir">
            <H2 icon="send">Pedir alteração</H2>
            {post.status === "aprovado" && <p className="adm-meta">O post está na fila: a versão nova volta para a sua revisão antes de sair.</p>}
            <form method="post" action="/admin/acoes/pedido" className="adm-form">
              <input type="hidden" name="id" value={post.id} />
              <input type="hidden" name="revision" value={post.revision} />
              <fieldset className="adm-targets">
                <legend>Onde</legend>
                {requestTargets(post).map((t, i) => (
                  <label key={t} className="adm-target">
                    <input type="radio" name="alvo" value={t} defaultChecked={i === 0} />
                    <span>{t}</span>
                  </label>
                ))}
              </fieldset>
              <div>
                <label htmlFor="pedido">O que mudar</label>
                <textarea id="pedido" name="pedido" required minLength={3} maxLength={REQUEST_BODY_MAX} placeholder="Ex.: o título do slide 2 está difícil de ler; aumente o contraste." />
                <Dictate target="pedido" />
              </div>
              <button className="adm-approve" type="submit">
                Enviar pedido
              </button>
            </form>
          </section>
        )}

        <section className="adm-card" id="historico">
          <H2 icon="clock">Histórico</H2>
          <Timeline entries={buildTimeline(post, activity)} highlight={rev ? Number(rev) : undefined} />
        </section>
      </main>

      {(canApprove || canApproveScript || canGoBack || canRequest || canDelete) && (
        <div className="adm-bar">
          {canRequest && (
            <a className="adm-btn adm-secondary" href="#pedir">
              <Icon name="message" /> Pedir alteração
            </a>
          )}
          {canApprove && (
            <button className="adm-btn adm-approve" type="button" popoverTarget="adm-confirm-aprovar">
              <Icon name="check" /> Aprovar
            </button>
          )}
          {canApproveScript && (
            <button className="adm-btn adm-approve" type="button" popoverTarget="adm-confirm-roteiro">
              <Icon name="check" /> Aprovar roteiro e imagens
            </button>
          )}
          {canGoBack && (
            <button className="adm-btn adm-quiet" type="button" popoverTarget="adm-confirm-voltar">
              <Icon name="x" /> Tirar da fila
            </button>
          )}
          {canDelete && (
            <button className="adm-btn adm-quiet" type="button" popoverTarget="adm-confirm-excluir">
              <Icon name="x" /> Excluir
            </button>
          )}
          {pendingDecision && <span className="adm-btn adm-disabled">{status.label}</span>}
        </div>
      )}

      {canApprove && win && (
        <div id="adm-confirm-aprovar" popover="auto" className="adm-pop adm-confirm" role="dialog" aria-label="Confirmar aprovação">
          <p>
            <strong>Aprovar a revisão {post.revision}</strong>
          </p>
          <ScheduleForm action="/admin/acoes/aprovar" popover="adm-confirm-aprovar" post={post} now={now} submit="Aprovar" />
        </div>
      )}
      {canApproveScript && (
        <div id="adm-confirm-roteiro" popover="auto" className="adm-pop adm-confirm" role="dialog" aria-label="Confirmar aprovação do roteiro">
          <p>
            <strong>Aprovar o roteiro e as imagens da revisão {post.revision}?</strong>
          </p>
          <p className="adm-meta">O Claude grava a voz do Gemini com estas falas e o post entra na fila para sair {when(post.publishAt)}. Dá para tirar da fila depois.</p>
          <form method="post" action="/admin/acoes/roteiro" className="adm-confirm-actions">
            <input type="hidden" name="id" value={post.id} />
            <input type="hidden" name="revision" value={post.revision} />
            <button className="adm-btn adm-secondary" type="button" popoverTarget="adm-confirm-roteiro" popoverTargetAction="hide">
              Cancelar
            </button>
            <button className="adm-btn adm-approve" type="submit">
              Aprovar roteiro
            </button>
          </form>
        </div>
      )}
      {canGoBack && (
        <div id="adm-confirm-horario" popover="auto" className="adm-pop adm-confirm" role="dialog" aria-label="Mudar horário">
          <p>
            <strong>Mudar o horário</strong>
          </p>
          <ScheduleForm action="/admin/acoes/reagendar" popover="adm-confirm-horario" post={post} now={now} submit="Salvar" />
        </div>
      )}
      {canGoBack && win && (
        <div id="adm-confirm-voltar" popover="auto" className="adm-pop adm-confirm" role="dialog" aria-label="Confirmar tirar da fila">
          <p>
            <strong>Tirar da fila de publicação?</strong>
          </p>
          <p className="adm-meta">
            O post volta para revisão e não sai {when(win.from.toISOString())}.{win.from.getTime() - now.getTime() < 15 * 60_000 && " Atenção: a publicação está muito perto; se o publicador já tiver começado, o post sai mesmo assim."}
          </p>
          <form method="post" action="/admin/acoes/voltar" className="adm-confirm-actions">
            <input type="hidden" name="id" value={post.id} />
            <input type="hidden" name="revision" value={post.revision} />
            <button className="adm-btn adm-secondary" type="button" popoverTarget="adm-confirm-voltar" popoverTargetAction="hide">
              Cancelar
            </button>
            <button className="adm-btn adm-warn" type="submit">
              Tirar da fila
            </button>
          </form>
        </div>
      )}
      {canDelete && (
        <div id="adm-confirm-excluir" popover="auto" className="adm-pop adm-confirm" role="dialog" aria-label="Confirmar exclusão">
          <p>
            <strong>Excluir {post.type === "reel" ? "este vídeo" : "este post"}?</strong>
          </p>
          <p className="adm-meta">
            Apaga o post, o roteiro, a capa e a mídia no GitHub. Ele some da fila e não dá para desfazer.{post.status === "aprovado" && Date.parse(post.publishAt) - now.getTime() < 15 * 60_000 && " Atenção: a publicação está muito perto; se o publicador já tiver começado, o post sai mesmo assim."}
          </p>
          <form method="post" action="/admin/acoes/excluir" className="adm-confirm-actions">
            <input type="hidden" name="id" value={post.id} />
            <input type="hidden" name="revision" value={post.revision} />
            <button className="adm-btn adm-secondary" type="button" popoverTarget="adm-confirm-excluir" popoverTargetAction="hide">
              Cancelar
            </button>
            <button className="adm-btn adm-warn" type="submit">
              Excluir
            </button>
          </form>
        </div>
      )}
    </>
  );
}
