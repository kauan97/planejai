import Link from "next/link";
import type { DestinationId } from "@/data/destinations";
import { contentPath, guideKind } from "@/content/pages";
import { plainText } from "@/content/markdown";
import type { ContentPage } from "@/content/schema";
import { photoOf } from "@/prototype/engine";
import { photoThumb } from "@/prototype/photo-src";
import { InlineIcon } from "../../(app)/_ui/Icon";
import s from "../../(app)/prototipo.module.css";

/**
 * Guide cards (06/12/2026, ux-critic + seo-critic): the guide's H1 is the link (stretched over the card, so the
 * anchor text stays the H1 and there is no link inside a link), the first line of its 30-second summary
 * as text (06/12/2026: the description repeated the title right above it; it stays in the meta), a badge
 * with the kind in words, and the cover picked by hand (`capa`). No
 * cover: the kind's icon, never another guide's photo. Phones: a compact row with a square thumbnail.
 * `eager`: how many of the first cards load at once (above the fold); the rest are lazy.
 */
export function GuideCards({ pages, eager = 0 }: { pages: ContentPage[]; eager?: number }) {
  return (
    <ul className={s.guideCards}>
      {pages.map((p, i) => {
        const kind = guideKind(p);
        const photo = p.capa ? photoOf(p.destino as DestinationId, p.capa) : null;
        const thumb = photo ? photoThumb(photo, 72) : null;
        return (
          <li key={`${p.destino}/${p.pagina}`} className={s.guideCard}>
            <div className={s.guideCardMedia} aria-hidden>
              {photo && thumb ? (
                <img
                  src={thumb.src}
                  srcSet={thumb.srcSet}
                  sizes="72px"
                  width={photo.width}
                  height={photo.height}
                  alt=""
                  loading={i < eager ? "eager" : "lazy"}
                  decoding="async"
                />
              ) : (
                <InlineIcon name={kind.icon} size={28} strokeWidth={1.6} />
              )}
            </div>
            <div className={s.guideCardBody}>
              <span className={s.guideCardKind}>
                <InlineIcon name={kind.icon} size={14} strokeWidth={2} />
                {kind.label}
              </span>
              <h3 className={s.guideCardTitle}>
                <Link href={contentPath(p)}>{p.h1}</Link>
              </h3>
              <p className={s.guideCardText}>{p.resumo?.[0] ? plainText(p.resumo[0]) : p.description}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
