/**
 * "Stories de ingressos" (tech lead, 28/12/2026): our own art per sight plus the counted link. He posts it by hand
 * because the Instagram API publishes a story without the link sticker (docs/desenho-ingressos-afiliados.md).
 */
import { requireAdmin } from "@/admin/session";
import { ticketStories } from "@/social/ticket-stories";
import { AdminHeader } from "../AdminHeader";
import { H2, Icon } from "../icons";
import { CopyLink } from "./CopyLink";

export const dynamic = "force-dynamic";

export default async function Stories() {
  await requireAdmin();
  const stories = ticketStories();
  return (
    <>
      <AdminHeader current="stories" />
      <main className="adm-main">
        <h1 className="adm-h1">
          <Icon name="ticket" size={24} /> Stories de ingressos
        </h1>
        <p className="adm-meta">Baixe a arte, poste no story e cole o link na figurinha de link, no espaço vazio abaixo do cupom.</p>

        <section className="adm-card">
          <H2 icon="ticket">Prontos para postar ({stories.length})</H2>
          {stories.length ? (
            <ul className="adm-stories">
              {stories.map((s) => (
                <li key={s.id}>
                  <img src={s.art} alt={`Arte do story: ${s.title}`} width={1080} height={1920} loading="lazy" />
                  <div>
                    <h3>{s.title}</h3>
                    <p className="adm-meta">{s.tip}</p>
                    {s.priceCheckedAt && (
                      <p className="adm-meta">
                        Preço conferido em {s.priceCheckedAt.split("-").reverse().join("/")}. Para postar em outro dia, confira de novo antes.
                      </p>
                    )}
                    <p className="adm-meta adm-stories-link">{s.link}</p>
                    <a className="adm-approve" href={s.art} download={`story-${s.id}.jpg`} aria-label={`Baixar a arte de ${s.title}`}>
                      <Icon name="download" /> Baixar arte
                    </a>
                    <CopyLink link={s.link} title={s.title} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-empty">Nenhuma arte com cupom válido. O cupom precisa ser testado de novo a cada 30 dias.</p>
          )}
        </section>
      </main>
    </>
  );
}
