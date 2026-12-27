/**
 * "Temas dos reels" (tech lead, 25/12/2026, pedido #7): the Claude's suggestions, with why now, the format, the plan of
 * the reel and the sources; he approves or refuses each one, or writes his own. The 9h automation makes reels only from
 * the approved ones (src/admin/reel-themes.ts).
 */
import { agoAt } from "@/admin/format";
import { listThemes, parseFontes, THEME_LIMITS, type Theme } from "@/admin/reel-themes";
import { requireAdmin } from "@/admin/session";
import { AdminHeader } from "../AdminHeader";
import { Dictate } from "../Dictate";
import { H2, Icon } from "../icons";

export const dynamic = "force-dynamic";

const OK: Record<string, string> = {
  aprovado: "Tema aprovado: ele entra na próxima rodada de reels (9h).",
  recusado: "Tema recusado: o Claude não sugere de novo.",
  novo: "Tema seu salvo e já aprovado. O Claude pesquisa os fatos quando fizer o reel.",
};
const ERRO: Record<string, string> = {
  texto: "Escreva o tema (pelo menos 3 caracteres).",
  decidido: "Esse tema já tinha sido decidido: nada mudou.",
};

export default async function Temas({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const env = await requireAdmin();
  const { ok, erro } = await searchParams;
  const now = new Date();
  const themes = env.DB ? await listThemes(env.DB).catch(() => []) : [];
  const by = (s: Theme["status"]) => themes.filter((t) => t.status === s);
  const suggested = by("sugerido");
  const approved = by("aprovado");
  const done = [...by("usado"), ...by("recusado")];

  return (
    <>
      <AdminHeader current="temas" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="calendar" size={24} /> Temas dos reels
        </h1>
        <p className="adm-meta">O Claude só faz reel com tema aprovado aqui. A rodada das 9h usa os aprovados mais antigos primeiro.</p>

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

        <section className="adm-card adm-req-attn" id="sugeridos">
          <H2 icon="sparkles">Para aprovar ({suggested.length})</H2>
          {suggested.length ? (
            <ul className="adm-req-list">
              {suggested.map((t) => (
                <ThemeItem key={t.id} t={t} now={now} decide />
              ))}
            </ul>
          ) : (
            <p className="adm-empty">Nenhuma sugestão esperando. O Claude sugere temas novos quando os aprovados acabam.</p>
          )}
        </section>

        <section className="adm-card" id="aprovados">
          <H2 icon="check">Aprovados, esperando o reel ({approved.length})</H2>
          {approved.length ? (
            <ul className="adm-req-list">
              {approved.map((t) => (
                <ThemeItem key={t.id} t={t} now={now} />
              ))}
            </ul>
          ) : (
            <p className="adm-empty">Nenhum tema aprovado: sem isso, a rodada das 9h não faz reel.</p>
          )}
        </section>

        <section className="adm-card" id="novo">
          <H2 icon="message">Sugerir um tema seu</H2>
          <form className="adm-form" method="post" action="/admin/acoes/tema">
            <input type="hidden" name="acao" value="novo" />
            <div>
              <label htmlFor="tema">Tema</label>
              <input id="tema" name="tema" required minLength={3} maxLength={THEME_LIMITS.tema} placeholder="Ex.: as 5 praias de água calma entre Floripa e Garopaba" />
            </div>
            <div>
              <label htmlFor="nota-novo">Detalhes (opcional)</label>
              <textarea id="nota-novo" name="nota" rows={3} maxLength={THEME_LIMITS.nota} placeholder="Formato, lugares, o que não pode faltar." />
              <Dictate target="nota-novo" />
            </div>
            <button className="adm-btn adm-approve" type="submit">
              <Icon name="check" size={18} /> Salvar e aprovar
            </button>
          </form>
        </section>

        {done.length > 0 && (
          <section className="adm-card" id="historico">
            <details className="adm-req-history">
              <summary>
                <Icon name="clock" size={18} /> Usados e recusados ({done.length})
              </summary>
              <ul className="adm-req-list">
                {done.map((t) => (
                  <ThemeItem key={t.id} t={t} now={now} />
                ))}
              </ul>
              <p className="adm-meta">Somem daqui depois de 120 dias.</p>
            </details>
          </section>
        )}
      </main>
    </>
  );
}

const STATUS: Record<Theme["status"], { label: string; tone: string }> = {
  sugerido: { label: "Para aprovar", tone: "revisar" },
  aprovado: { label: "Aprovado", tone: "ok" },
  usado: { label: "Virou reel", tone: "ok" },
  recusado: { label: "Recusado", tone: "erro" },
};

function ThemeItem({ t, now, decide = false }: { t: Theme; now: Date; decide?: boolean }) {
  const fontes = parseFontes(t.fontes);
  return (
    <li id={`t${t.id}`} className="adm-req">
      <p className="adm-status-line">
        <span className="adm-status" data-tone={STATUS[t.status].tone}>
          {STATUS[t.status].label}
        </span>
        <span className="adm-meta">
          {[t.cidade, t.formato, t.origem === "tech_lead" ? "seu" : null].filter(Boolean).join(" · ")}
          {" · "}
          {agoAt(t.created_at, now)}
        </span>
      </p>
      <p className="adm-req-body">
        <strong>{t.tema}</strong>
      </p>
      {t.por_que && <p className="adm-meta">Por que agora: {t.por_que}</p>}
      {t.roteiro && <p className="adm-req-body">{t.roteiro}</p>}
      {fontes.length > 0 && (
        <ul className="adm-meta">
          {fontes.map((f) => (
            <li key={f.label + (f.url ?? "")}>{f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.label}</a> : f.label}</li>
          ))}
        </ul>
      )}
      {t.nota && <p className="adm-meta">Sua nota: {t.nota}</p>}
      {t.post_id && (
        <p className="adm-meta">
          <a href={`/admin/post/${t.post_id}`}>Ver o post {t.post_id}</a>
        </p>
      )}
      {decide && (
        <form className="adm-form" method="post" action="/admin/acoes/tema">
          <input type="hidden" name="id" value={t.id} />
          <div>
            <label htmlFor={`nota-${t.id}`}>Nota para o Claude (opcional)</label>
            <textarea id={`nota-${t.id}`} name="nota" rows={2} maxLength={THEME_LIMITS.nota} placeholder="Ex.: aprovado, mas foque em quem vai com criança." />
          </div>
          <div className="adm-confirm-actions">
            <button className="adm-btn adm-quiet" type="submit" name="acao" value="recusar">
              <Icon name="x" size={18} /> Recusar
            </button>
            <button className="adm-btn adm-approve" type="submit" name="acao" value="aprovar">
              <Icon name="check" size={18} /> Aprovar
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
