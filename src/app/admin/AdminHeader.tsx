/**
 * Top bar of every admin page: the bell (notifications.ts) and the menu. Both are native popovers: light dismiss,
 * Esc and focus handling come from the browser, with no JS of ours.
 */
import { agoAt } from "@/admin/format";
import { loadBell, type BellItem, type BellKind } from "@/admin/notifications";
import { localQueueRoot } from "@/admin/queue-source";
import { adminEnv } from "@/admin/session";
import { ALL_CONTENT_PAGES, contentPath } from "@/content/pages";
import { Icon, type IconName } from "./icons";

const GUIDE_TITLE = new Map(ALL_CONTENT_PAGES.map((p) => [contentPath(p), p.h1]));

export type Section = "pedidos" | "temas" | "stories" | "instagram" | "reels" | "comentarios" | "metricas" | "roteiros" | "jornada" | "interacoes" | "negocios" | "acesso";

const SECTIONS: { id: Section; label: string; href: string; icon: IconName }[] = [
  { id: "instagram", label: "Fila do Instagram", href: "/admin", icon: "instagram" },
  { id: "pedidos", label: "Pedidos ao Claude", href: "/admin/pedidos", icon: "sparkles" },
  { id: "temas", label: "Temas dos reels", href: "/admin/temas", icon: "calendar" },
  { id: "stories", label: "Stories de ingressos", href: "/admin/stories", icon: "ticket" },
  { id: "comentarios", label: "Comentários do Instagram", href: "/admin/comentarios", icon: "send" },
  { id: "reels", label: "Desempenho dos reels", href: "/admin/reels", icon: "play" },
  { id: "metricas", label: "Métricas", href: "/admin/metricas", icon: "chart" },
  { id: "roteiros", label: "Roteiros criados", href: "/admin/roteiros", icon: "route" },
  { id: "jornada", label: "Jornadas", href: "/admin/jornada", icon: "users" },
  { id: "interacoes", label: "Avaliações e interações", href: "/admin/interacoes", icon: "message" },
  { id: "negocios", label: "Negócios cadastrados", href: "/admin/negocios", icon: "store" },
  { id: "acesso", label: "Acesso e Face ID", href: "/admin/acesso", icon: "key" },
];

/** The three screens about what people do on the site, as tabs in the top bar. */
const TABS: { id: Section; label: string; href: string }[] = [
  { id: "metricas", label: "Métricas", href: "/admin/metricas" },
  { id: "roteiros", label: "Roteiros", href: "/admin/roteiros" },
  { id: "jornada", label: "Jornadas", href: "/admin/jornada" },
];

const ICON: Record<BellKind, IconName> = { pedido: "sparkles", tema: "calendar", negocio: "store", entrega: "sparkles", comentario: "send", avaliacao: "star", curtida: "heart", reporte: "flag", marco: "target", resumo: "calendar", saude: "alert" };

/** The popover shows the first ones; the rest are in their screens (the count on the bell stays the total). */
const BELL_SHOWN = 8;

function BellList({ items, now }: { items: BellItem[]; now: Date }) {
  if (!items.length)
    return (
      <div className="adm-empty-state">
        <Icon name="check" size={28} />
        <p>Tudo visto. Entregas do Claude, avaliações, curtidas e o resumo do dia aparecem aqui.</p>
      </div>
    );
  return (
    <>
    <ul className="adm-notif-list">
      {items.slice(0, BELL_SHOWN).map((it) => (
        <li key={it.key} data-low={it.low || undefined}>
          <a href={`/admin/ir/${it.key}`}>
            <span className="adm-avatar" data-a={it.low ? "reporte" : it.kind} aria-hidden>
              <Icon name={it.low ? "alert" : ICON[it.kind]} size={17} />
            </span>
            <span>
              <strong>
                {it.low && <span className="adm-sr">Nota baixa: </span>}
                {it.title}
                {it.count ? ` (${it.count}×)` : ""}
              </strong>
              {it.low && (
                <span className="adm-notif-low" aria-hidden="true">
                  Nota baixa: vale ler
                </span>
              )}
              {it.detail && <span className="adm-notif-detail">{GUIDE_TITLE.get(it.detail) ?? it.detail}</span>}
              <span className="adm-meta adm-with-ic">
                <Icon name="clock" size={13} /> {agoAt(it.at, now)}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
    {items.length > BELL_SHOWN && (
      <a className="adm-notif-more" href="/admin/interacoes">
        Ver as outras {items.length - BELL_SHOWN} em Interações <Icon name="chevronRight" size={16} />
      </a>
    )}
    </>
  );
}

/** Props are plain values on purpose: React (dev) serializes server component props, and the Worker env holds a
 * service binding that breaks when touched that way. */
export async function AdminHeader({ current, pendingCount }: { current?: Section; pendingCount?: number }) {
  const env = adminEnv();
  const now = new Date();
  const items = env.DB ? await loadBell(env.DB, now).catch(() => []) : [];
  const n = items.length;
  const local = localQueueRoot(env) !== null;
  const tabs = TABS.some((t) => t.id === current);
  return (
    <header className="adm-top" data-tabs={tabs || undefined}>
      {/* Logged-in admin = the tech lead's device: mark it internal (track.ts), also inside the Home Screen app, whose
          storage is its own on iOS (24/12/2026). Same key and value as ?interno=1. */}
      <script dangerouslySetInnerHTML={{ __html: `try{localStorage.setItem("planejai:interno","1")}catch(e){}` }} />
      <a className="adm-brand" href="/admin">
        <span className="adm-logo" aria-hidden="true">
          R
        </span>
        Roteiro <b>SC</b> <span className="adm-badge">{local ? "teste local" : "admin"}</span>
      </a>
      {tabs && (
        <nav className="adm-tabs" aria-label="Uso do site">
          {TABS.map((t) => (
            <a key={t.id} href={t.href} aria-current={current === t.id ? "page" : undefined}>
              {t.label}
            </a>
          ))}
        </nav>
      )}
      <div className="adm-top-actions">
        <button className="adm-icon" type="button" popoverTarget="adm-notif" aria-label={n ? `Notificações: ${n} nova${n > 1 ? "s" : ""}` : "Notificações: nada novo"}>
          <Icon name="bell" size={22} />
          {n > 0 && <span className="adm-dot">{n > 9 ? "9+" : n}</span>}
        </button>
        <button className="adm-icon" type="button" popoverTarget="adm-menu" aria-label="Menu">
          <Icon name="menu" size={22} />
        </button>
      </div>

      <div id="adm-notif" popover="auto" className="adm-pop" role="dialog" aria-label="Notificações">
        <div className="adm-pop-head">
          <strong>Novidades</strong>
          {n > 0 && (
            <form method="post" action="/admin/acoes/notificacoes">
              <button className="adm-link adm-tap" type="submit">
                Marcar tudo como visto
              </button>
            </form>
          )}
        </div>
        <BellList items={items} now={now} />
      </div>

      <nav id="adm-menu" popover="auto" className="adm-pop adm-menu" aria-label="Seções do painel">
        <ul>
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={s.href} aria-current={current === s.id ? "page" : undefined}>
                <Icon name={s.icon} size={20} />
                <span className="adm-menu-label">{s.label}</span>
                {s.id === "instagram" && pendingCount ? (
                  <span className="adm-count" aria-label={`${pendingCount} para revisar`}>
                    {pendingCount}
                  </span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
        <hr />
        <ul>
          <li>
            <a href="/?interno=1" target="_blank" rel="noopener">
              <Icon name="eyeOff" size={20} />
              <span className="adm-menu-label">
                Abrir o site sem contar
                <small className="adm-menu-hint">marca este aparelho como interno: suas visitas não entram nas métricas</small>
              </span>
              <Icon name="external" size={16} />
            </a>
          </li>
          <li>
            <form method="post" action="/admin/acoes/sair">
              <button className="adm-menu-btn" type="submit">
                <Icon name="logout" size={20} />
                <span className="adm-menu-label">Sair</span>
              </button>
            </form>
          </li>
        </ul>
      </nav>
    </header>
  );
}
