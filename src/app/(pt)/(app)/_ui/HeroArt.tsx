import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { Icon } from "./Icon";
import { Mascot } from "./Mascot";
import s from "./HeroArt.module.css";

/**
 * Decorative hero scene: island, sea, sun, a plane circling the island on a dashed route and three
 * floating "itinerary" cards. Pure SVG + CSS (zero client JS), hidden from assistive tech, frozen
 * with prefers-reduced-motion. The cards are illustrative, so they carry no prices.
 */
export function HeroArt({ lang }: { lang: Lang }) {
  const a = uiOf(lang).home.art;
  return (
    <div className={s.art} aria-hidden>
      <svg className={s.scene} viewBox="0 0 480 400" focusable="false">
        <defs>
          <linearGradient id="hero-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={s.skyTop} />
            <stop offset="1" className={s.skyBottom} />
          </linearGradient>
          <linearGradient id="hero-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={s.seaTop} />
            <stop offset="1" className={s.seaBottom} />
          </linearGradient>
          <clipPath id="hero-frame">
            <rect width="480" height="400" rx="28" />
          </clipPath>
        </defs>
        <g clipPath="url(#hero-frame)">
          <rect width="480" height="400" fill="url(#hero-sky)" />
          <g className={s.sun}>
            <circle cx="372" cy="92" r="34" className={s.sunCore} />
            <circle cx="372" cy="92" r="52" className={s.sunHalo} />
          </g>
          <g className={s.cloudA}>
            <path className={s.cloud} d="M70 86a18 18 0 0 1 34-6 14 14 0 0 1 22 12H62a10 10 0 0 1 8-6z" />
          </g>
          <g className={s.cloudB}>
            <path className={s.cloud} d="M250 54a14 14 0 0 1 26-4 11 11 0 0 1 17 9h-50a8 8 0 0 1 7-5z" />
          </g>
          <rect y="236" width="480" height="164" fill="url(#hero-sea)" />
          {/* island */}
          <path className={s.hillBack} d="M118 246c26-54 66-86 104-86 30 0 52 20 70 46 14-16 30-24 48-24 30 0 52 30 64 64z" />
          <path className={s.hillFront} d="M150 250c18-30 44-48 72-48 26 0 46 16 60 34 12-10 26-14 40-14 22 0 38 12 48 28z" />
          <path className={s.sand} d="M132 250c40 12 220 12 272 0-14 14-44 22-136 22s-120-8-136-22z" />
          {/* lighthouse */}
          <g className={s.lighthouse}>
            <path d="M330 222l4-30h8l4 30z" />
            <rect x="331" y="186" width="14" height="6" rx="1" />
            <path className={s.beam} d="M338 189l60-14v28z" />
          </g>
          {/* waves */}
          <g className={s.waves}>
            <path d="M-40 300q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" />
            <path d="M-20 334q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" />
            <path d="M-40 368q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" />
          </g>
          {/* boat */}
          <g transform="translate(270 22)">
          <g className={s.boat}>
            <path d="M60 314h44l-8 10H68z" />
            <path className={s.sail} d="M82 312V284l16 26z" />
          </g>
          </g>
          {/* dashed flight route around the island + plane */}
          <circle cx="262" cy="214" r="150" className={s.route} />
          <g className={s.orbit}>
            <g transform="translate(250 52) rotate(45 12 12)">
              <circle cx="12" cy="12" r="17" className={s.planeBg} />
              <g className={s.plane}>
                <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
              </g>
            </g>
          </g>
        </g>
      </svg>

      <div className={`${s.chip} ${s.chipA}`}>
        <span className={s.chipIcon}>
          <Icon name="sun" size={16} />
        </span>
        <span>
          <b>{a.day}</b>
          <small>{a.calm}</small>
        </span>
      </div>
      <div className={`${s.chip} ${s.chipB}`}>
        <span className={`${s.chipIcon} ${s.chipIconSun}`}>
          <Icon name="sunset" size={16} />
        </span>
        <span>
          <b>{a.sunset}</b>
          <small>{a.viewpoint}</small>
        </span>
      </div>
      <div className={`${s.chip} ${s.chipC}`}>
        <span className={s.chipIcon}>
          <Icon name="wallet" size={16} />
        </span>
        <span>
          <b>{a.budget}</b>
          <small>{a.parts}</small>
          <span className={s.bars}>
            <i style={{ width: "46%" }} />
            <i style={{ width: "28%" }} />
            <i style={{ width: "16%" }} />
          </span>
        </span>
      </div>
      <div className={s.owl}>
        <Mascot size={72} />
      </div>
    </div>
  );
}
