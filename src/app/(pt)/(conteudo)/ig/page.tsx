import type { Metadata } from "next";
import Link from "next/link";
import { toolRobots } from "@/app/site";
import { areaName, guideCities, hubPath } from "@/content/pages";
import { ticketsByCity, validTickets } from "@/prototype/ticket-list";
import { CopyCoupon } from "../../(app)/_ui/CopyCoupon";
import { igVia } from "@/social/ig-links";
import s from "../../(app)/prototipo.module.css";
import { IG_INTERNAL_LINKS_SCRIPT, IG_OPEN_SCRIPT } from "./open-script";
import { loadIgLinks } from "./source";

// The page with each post's guide (19/12/2026); since 24/12/2026 linked from comments, captions and story stickers, the bio holds the domain root. The newest post comes first: people arrive from the post they just saw. noindex, follow and out of the sitemap: a list of links with no
// search of its own (SEO guardrail), rendered per request so a reel appears as soon as it is published.
export const metadata: Metadata = {
  title: "Links do Instagram",
  description: "Os guias dos últimos posts do @roteiro_sc e o roteiro dia a dia grátis.",
  alternates: { canonical: "/ig" },
  robots: toolRobots,
};
export const dynamic = "force-dynamic";

const KIND: Record<string, string> = { reel: "Reel", carousel: "Carrossel", image: "Post" };
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });

export default async function IgLinksPage() {
  const links = (await loadIgLinks()) ?? [];
  const via = igVia("hub");
  const tickets = validTickets();
  const cities = ticketsByCity(tickets);
  // One code or seller for every ticket is said once, above the list; otherwise each line shows its own.
  const only = (values: (string | null)[]) => (new Set(values).size === 1 ? values[0]! : null);
  const coupon = only(tickets.map((x) => x.offer.coupon));
  const seller = only(tickets.map((x) => x.offer.label));
  const post = (l: (typeof links)[number], newest: boolean) => (
    <li key={l.id}>
      <Link href={l.href} className={s.cardLink}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className={`${s.small} ${s.muted}`} style={{ display: "block" }}>
            {newest ? "Post mais recente" : KIND[l.type] ?? "Post"} · {day(l.publishedAt)}
          </span>
          <strong style={{ display: "block", fontSize: "1.1rem" }}>{l.label}</strong>
        </span>
        <span aria-hidden="true">›</span>
      </Link>
    </li>
  );
  return (
    <article className={`${s.guideNarrow} ${s.contentPage}`}>
      <script dangerouslySetInnerHTML={{ __html: IG_OPEN_SCRIPT }} />
      <h1 className={s.contentH1}>Links do Instagram</h1>
      <p className={s.lead}>O guia de cada post do @roteiro_sc, do mais novo para o mais antigo.</p>

      {links[0] && <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 12 }}>{post(links[0], true)}</ul>}

      {/* Tickets right after the newest post: who comes from a comment about a coupon must not scroll the whole list. */}
      {tickets.length > 0 && (
        <section aria-labelledby="ingressos" className={s.homeTickets}>
          <h2 id="ingressos" className={s.contentH2}>
            Ingressos em {cities.length === 1 ? cities[0]!.city : "Santa Catarina"}
          </h2>
          {coupon && (
            <div className={s.couponBar}>
              <CopyCoupon code={coupon} />
            </div>
          )}
          <p>{coupon ? "Copie o cupom, escolha o passeio e cole no carrinho." : "Escolha o passeio."}</p>
          {/* One <details> per city, no JS: the first (Balneário Camboriú) open. */}
          {cities.map((c, i) => (
            <details key={c.city} className={s.ticketCity} open={i === 0}>
              <summary>
                {c.city} <span className={s.muted}>({c.tickets.length})</span>
              </summary>
              <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 12 }}>
                {c.tickets.map((x) => (
                  <li key={x.id}>
                    <a href={`/i/${x.id}?de=ig`} suppressHydrationWarning className={s.homeTicket} rel="sponsored nofollow noopener">
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <strong style={{ display: "block", fontSize: "1.1rem" }}>
                          <span aria-hidden="true">★ </span>
                          {x.name}
                          <span className={s.srOnly}>, ingresso em parceiro do Roteiro SC</span>
                        </strong>
                        {(!seller || (!coupon && x.offer.coupon)) && (
                          <span className={`${s.small} ${s.muted}`} style={{ display: "block" }}>
                            {[!seller && x.offer.label, !coupon && x.offer.coupon && `cupom ${x.offer.coupon}`].filter(Boolean).join(" · ")}
                          </span>
                        )}
                      </span>
                      <span className={s.homeTicketGo} aria-hidden="true">Ver ›</span>
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
          <p className={`${s.small} ${s.muted}`}>{seller && `Venda pela ${seller}. `}★ Links de parceiro, que ajudam a manter o Roteiro SC grátis.</p>
          <script dangerouslySetInnerHTML={{ __html: IG_INTERNAL_LINKS_SCRIPT }} />
        </section>
      )}

      {links.length > 1 && (
        <section aria-labelledby="posts">
          <h2 id="posts" className={s.contentH2}>
            Outros posts
          </h2>
          <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 12 }}>{links.slice(1).map((l) => post(l, false))}</ul>
        </section>
      )}

      <Link href={`/?via=${igVia("roteiro")}`} className={s.btn} style={{ width: "100%", margin: "20px 0 4px" }}>
        Monte seu roteiro dia a dia, grátis
      </Link>

      <h2 className={s.contentH2}>Guias por cidade</h2>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexWrap: "wrap", gap: 10 }}>
        {guideCities().filter((c) => c.hub).map((c) => (
          <li key={c.destino}>
            <Link href={`${hubPath(c.destino)}?via=${via}`} className={s.btnSoft}>
              {areaName(c.destino)}
            </Link>
          </li>
        ))}
      </ul>
    </article>
  );
}
