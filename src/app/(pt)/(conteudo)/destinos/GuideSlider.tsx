import Link from "next/link";
import type { ReactNode } from "react";
import type { DestinationId } from "@/data/destinations";
import { areaName, contentPath, guideKind, isStatePage } from "@/content/pages";
import type { ContentPage } from "@/content/schema";
import { photoOf } from "@/prototype/engine";
import { guideMinutes } from "@/content/guide-minutes";
import { photoSrc, photoSrcSet } from "@/prototype/photo-src";
import { InlineIcon, type IconName } from "../../(app)/_ui/Icon";
import { SliderArrows } from "./SliderArrows";
import s from "../../(app)/prototipo.module.css";

/** Anchor of the full list on a city hub ("Ver todos" on /destinos lands there). */
export const ALL_GUIDES_ID = "todos-os-guias";

/** One card of a slider: a guide or a place. `href` absent: a card without a link (a place with no page). */
export type SlideItem = {
  key: string;
  title: string;
  href?: string;
  photo: ReturnType<typeof photoOf>;
  badge: { icon: IconName; label: string };
  meta: ReactNode;
};

/**
 * Cards in a horizontal slider (06/12/2026, ux-critic + seo-critic; the tech lead asked for it wherever a list
 * of raw links stood): end of every guide, the home, the city hub, the place pages. Server HTML only: every
 * card and link is in the page (CSS scroll-snap, no carousel library); the arrows are a small island for
 * mouse users. Each card's one link is its title (the guide's H1, the place's name), stretched over the card.
 * Photo 16:10 with the kind badge on it; no photo: the kind's icon on a tile of the same shape, never a
 * generic photo. With 1–2 cards there is nothing to slide: a plain grid.
 */
export function CardSlider({
  id,
  title,
  items,
  more,
  as: Tag = "section",
  wide = false,
  eager = 0,
  anchor,
  children,
}: {
  /** Base for the heading id and the scroll container id. */
  id: string;
  title: string;
  items: SlideItem[];
  /** "Ver todos" link; `hidden` completes the label for screen readers only (a short line on the phone). */
  more?: { href: string; label: string; hidden?: string };
  as?: "section" | "nav";
  /** Home: 4 cards per view on a wide screen (the text column of a guide fits ~2.5). */
  wide?: boolean;
  /** How many of the first photos load at once (a slider at the top of the page). */
  eager?: number;
  /** id of the whole block (an in-page anchor, e.g. /destinos#guias-<cidade>). */
  anchor?: string;
  /** Between the heading and the cards (the home's city links). */
  children?: ReactNode;
}) {
  if (!items.length) return null;
  const slides = items.length >= 3;
  const listId = `${id}-lista`;
  return (
    <Tag id={anchor} aria-labelledby={id} className={`${s.slider} ${wide ? s.sliderWide : ""}`}>
      <div className={s.sliderHead}>
        <h2 id={id} className={s.sliderTitle}>
          {title}
        </h2>
        {more && (
          <Link href={more.href} className={s.sliderMore}>
            {more.label.split(" ").slice(0, -1).join(" ")}{" "}
            <span className={s.keepEnd}>
              {more.label.split(" ").at(-1)}
              <InlineIcon name="chevronRight" size={16} strokeWidth={2} />
              {more.hidden && <span className={s.srOnly}> {more.hidden}</span>}
            </span>
          </Link>
        )}
        {slides && <SliderArrows target={listId} prevLabel="Anteriores" nextLabel="Próximos" icon={<InlineIcon name="chevronRight" size={20} strokeWidth={2} />} />}
      </div>
      {children}
      {/* Focusable region: the keyboard can scroll it, and Tab through the cards scrolls it too. */}
      <div id={listId} className={slides ? s.sliderViewport : undefined} {...(slides ? { role: "region", "aria-label": title, tabIndex: 0 } : {})}>
        <ul className={slides ? s.sliderList : s.sliderGrid}>
          {items.map((it, i) => (
            <li key={it.key} className={s.slideCard}>
              <div className={s.slideMedia}>
                {it.photo ? (
                  <img
                    src={photoSrc(it.photo, 500)}
                    srcSet={photoSrcSet(it.photo)}
                    sizes={wide ? "(min-width: 1100px) 270px, 72vw" : "(min-width: 720px) 350px, 72vw"}
                    width={it.photo.width}
                    height={it.photo.height}
                    alt=""
                    loading={i < eager ? "eager" : "lazy"}
                    decoding="async"
                  />
                ) : (
                  <span className={s.slideIcon} aria-hidden>
                    <InlineIcon name={it.badge.icon} size={34} strokeWidth={1.5} />
                  </span>
                )}
                <span className={s.slideKind}>
                  <InlineIcon name={it.badge.icon} size={13} strokeWidth={2.2} />
                  {it.badge.label}
                </span>
              </div>
              <div className={s.slideBody}>
                <h3 className={s.slideTitle}>{it.href ? <Link href={it.href}>{it.title}</Link> : it.title}</h3>
                <p className={s.slideMeta}>{it.meta}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Tag>
  );
}

/**
 * Guides as slider cards: the H1 as the link, the kind badge, the hand-picked cover (`capa`), the city and the
 * reading time with the clock (the same number as the guide's page; computing it loads the guide's city, so
 * the cover's photoOf finds its data).
 */
export async function GuideSlider({ pages, ...rest }: Omit<Parameters<typeof CardSlider>[0], "items"> & { pages: ContentPage[] }) {
  const minutes = await Promise.all(pages.map(guideMinutes));
  const items: SlideItem[] = pages.map((p, i) => {
    const kind = guideKind(p);
    return {
      key: `${p.destino}/${p.pagina}`,
      title: p.h1,
      href: contentPath(p),
      photo: p.capa && !isStatePage(p) ? photoOf(p.destino as DestinationId, p.capa) : null,
      badge: { icon: kind.icon, label: kind.label },
      meta: (
        <>
          <span>{areaName(p.destino)}</span>
          <span className={s.slideTime}>
            <InlineIcon name="clock" size={14} strokeWidth={2} />
            {/* Only "5 min" on the card (tech lead, 06/12/2026: the long label wrapped); the rest for screen readers. */}
            {minutes[i]} min<span className={s.srOnly}> de leitura</span>
          </span>
        </>
      ),
    };
  });
  return <CardSlider {...rest} items={items} />;
}
