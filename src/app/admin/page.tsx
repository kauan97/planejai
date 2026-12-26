import { ago, postTitle, TYPE_LABEL, when } from "@/admin/format";
import type { QueueItem } from "@/admin/github";
import { previewOf } from "@/admin/preview";
import { loadQueue, localQueueRoot } from "@/admin/queue-source";
import { requireAdmin } from "@/admin/session";
import { displayStatus, publishWindow } from "@/admin/status";
import { openRequests, recentDecisions, unseenPosts } from "@/admin/store";
import { AdminHeader } from "./AdminHeader";
import { H2, Icon, type IconName } from "./icons";
import { Pager } from "./Pager";
import { pageCount, pageHref, parsePage } from "./pager";

export const dynamic = "force-dynamic";

type Open = Map<string, { n: number; oldest: string }>;
type Group = { id: string; title: string; icon: IconName; empty: string; pick: (i: QueueItem, open: Open) => boolean; paged?: boolean };

const GROUPS: Group[] = [
  { id: "revisar", title: "Para revisar", icon: "inbox", empty: "Nada esperando você.", pick: (i, open) => i.post?.status === "pendente" && !open.has(i.id) },
  { id: "claude", title: "Com o Claude", icon: "sparkles", empty: "", pick: (i, open) => i.post?.status === "pendente" && open.has(i.id) },
  { id: "problema", title: "Com problema", icon: "alert", empty: "", pick: (i) => !i.post || i.post.status === "erro" },
  { id: "fila", title: "Fila de publicação", icon: "hourglass", empty: "Nenhum post aprovado esperando o horário.", pick: (i) => i.post?.status === "aprovado" },
  { id: "publicados", title: "Publicados", icon: "send", empty: "", pick: (i) => i.post?.status === "publicado", paged: true },
];

/** Published posts per page; the other groups are short by nature and show everything. */
const PUBLISHED_PAGE = 10;

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ pub?: string; excluido?: string }> }) {
  const env = await requireAdmin();
  const q = await searchParams;
  const now = new Date();
  let items: QueueItem[] = [];
  let failure: string | undefined;
  try {
    items = await loadQueue(env);
  } catch (e) {
    failure = e instanceof Error ? e.message : String(e);
  }
  const db = env.DB;
  const [open, decisions, unseen] = db
    ? await Promise.all([openRequests(db), recentDecisions(db, now), unseenPosts(db)]).catch(() => [new Map() as Open, new Map(), new Set<string>()] as const)
    : ([new Map() as Open, new Map(), new Set<string>()] as const);
  const local = localQueueRoot(env) !== null;
  items.sort((a, b) => (a.post?.publishAt ?? "").localeCompare(b.post?.publishAt ?? ""));
  const pendingCount = items.filter((i) => i.post?.status === "pendente").length;

  return (
    <>
      <AdminHeader current="instagram" pendingCount={pendingCount} />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="instagram" size={24} /> Fila do Instagram
        </h1>
        {local && (
          <p className="adm-msg" data-k="info">
            Teste local: aprovar e tirar da fila só registram aqui; nada vai para o GitHub nem para o Instagram.
          </p>
        )}
        {q.excluido && /^[a-z0-9-]+$/.test(q.excluido) && (
          <p className="adm-msg" data-k="ok" role="status">
            Exclusão de {q.excluido} enviada: em cerca de um minuto o GitHub apaga o post e a mídia, e ele some da fila.
          </p>
        )}
        {failure && (
          <p className="adm-msg" data-k="erro" role="alert">
            Não consegui ler a fila no GitHub: {failure}
          </p>
        )}
        {GROUPS.map(({ id, title, icon, empty, pick, paged }) => {
          let group = items.filter((i) => pick(i, open));
          const total = group.length;
          const pages = paged ? pageCount(total, PUBLISHED_PAGE) : 1;
          const page = paged ? parsePage(q.pub, pages) : 1;
          if (paged) group = group.reverse().slice((page - 1) * PUBLISHED_PAGE, page * PUBLISHED_PAGE);
          if (!group.length && !empty) return null;
          return (
            <section className="adm-card" key={id} id={id}>
              <H2 icon={icon}>
                {title}
                {total > 0 && <span className="adm-h2-count">{total}</span>}
              </H2>
              {!group.length ? (
                <p className="adm-empty">
                  <Icon name={id === "revisar" ? "check" : "inbox"} size={20} /> {empty}
                </p>
              ) : (
                <ul className="adm-list">
                  {group.map((item) => {
                    const post = item.post;
                    const shown = post && !post.mediaRemovedAt ? previewOf(post, local) : undefined;
                    const thumb = shown && (post?.type === "reel" ? shown.cover : shown.images[0]);
                    const req = open.get(item.id);
                    const requests = req?.n ?? 0;
                    const status = post ? displayStatus(post, decisions.get(item.id) ?? null, requests) : undefined;
                    const isNew = unseen.has(item.id);
                    const detail = !post
                      ? item.problem
                      : post.status === "publicado"
                        ? `Publicado ${when(post.publishedAt!)}`
                        : post.status === "aprovado"
                          ? `Previsão: ${when(publishWindow(post, now).from.toISOString())}`
                          : `Horário marcado: ${when(post.publishAt)}`;
                    return (
                      <li key={item.id}>
                        <a href={`/admin/post/${item.id}`}>
                          {thumb ? <img className="adm-thumb" src={thumb} alt="" loading="lazy" /> : <span className="adm-thumb" aria-hidden />}
                          <span className="adm-row">
                            <span className="adm-row-title">
                              <strong>{post ? postTitle(post) : item.id}</strong>
                              {isNew && <span className="adm-new">novo</span>}
                            </span>
                            {post && <span className="adm-slug">{item.id}</span>}
                            {status && (
                              <span className="adm-status" data-tone={status.tone}>
                                {status.label}
                              </span>
                            )}
                            <span className="adm-meta">
                              {post ? `${TYPE_LABEL[post.type]} · revisão ${post.revision} · ` : ""}
                              {detail}
                              {req && ` · ${req.n} pedido${req.n > 1 ? "s" : ""} há ${ago(req.oldest, now).replace(/^há /, "")}`}
                            </span>
                          </span>
                          <Icon name="chevronRight" size={20} className="adm-chevron" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
              {paged && <Pager page={page} pages={pages} href={(p) => pageHref("/admin", {}, "pub", p, "#publicados")} label="Páginas de publicados" />}
            </section>
          );
        })}
      </main>
    </>
  );
}
