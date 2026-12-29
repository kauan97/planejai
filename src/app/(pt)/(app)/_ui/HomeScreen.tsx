import Link from "next/link";
import type { Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { footerAreas, GUIDES_PATH, homeGuides } from "@/content/pages";
import { ticketsByCity, validTickets } from "@/prototype/ticket-list";
import { ticketPhoto } from "@/prototype/ticket-photos";
import { GuideSlider } from "../../(conteudo)/destinos/GuideSlider";
import { PhotoCredit } from "../../(conteudo)/destinos/PhotoCredit";
import { ORGANIZATION, SITE } from "@/app/site";
import { HeroArt } from "./HeroArt";
import { HomeTickets, TicketJump } from "./HomeTickets";
import { HowVideo } from "./HowVideo";
import { ISLAND, PIN, ROUTE, STATE } from "./Logo";
import { Icon } from "./Icon";
import { TellTrip } from "./TellTrip";
import { NewTripReset } from "./NewTripReset";
import s from "../prototipo.module.css";

/** The video 02 cut for the site (15/12/2026): ends on the PDF, without the "link na bio" of the social version. */
const HOW_VIDEO = "/videos/como-funciona-29b71904.mp4";

export function HomeScreen({ lang }: { lang: Lang }) {
  const t = uiOf(lang).home;
  const [h1, mark, h2, brand, h3] = t.headline;
  // Guides picked by search intent (pages.ts).
  const guides = lang === "pt" ? homeGuides() : [];
  // Partner tickets with our coupon, for who comes from the Instagram bio (28/12/2026). Portuguese only, like /ig.
  // One tab per city (29/12/2026); the credits are rendered here, so the client block stays small.
  const ticketCities = (lang === "pt" ? ticketsByCity(validTickets()) : []).map((g) => ({
    city: g.city,
    tickets: g.tickets.map(({ id, name, offer }) => {
      const photo = ticketPhoto(id);
      return { id, name, offer, image: photo?.src, credit: photo?.credit && <PhotoCredit photo={photo.credit} name={name} thumb /> };
    }),
  }));
  // The site and its publisher (structured data only where it is real: no SearchAction, no ratings).
  const jsonLd = [
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE.url}/#site`, name: "Roteiro SC", alternateName: ["roteirosc", "roteirosc.com.br"], url: `${SITE.url}/`, inLanguage: lang === "es" ? "es" : "pt-BR", publisher: { "@id": ORGANIZATION["@id"] } },
    { "@context": "https://schema.org", ...ORGANIZATION },
  ];
  return (
    <div className={s.home}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className={s.hero}>
        {/* No entrance animation here: the headline is the LCP, and a fade from opacity 0 delays it (Lighthouse, 02/12/2026). */}
        <div className={s.stack}>
          <span className={s.overline}>{t.overline}</span>
          <h1 className={s.display}>
            {h1}
            <span className={s.marker}>{mark}</span>
            {h2}
            <span style={{ color: "var(--brand)" }}>{brand}</span>
            {h3}
          </h1>
          <p className={s.lead}>{t.lead}</p>
          <div className={s.metaRow}>
            {t.promises.map((p) => (
              <span key={p}>
                <Icon name="check" size={16} style={{ color: "var(--brand)" }} />
                {p}
              </span>
            ))}
          </div>
          {/* "Conte sua viagem" in both languages (E4, 14/12/2026: Spanish read by the same rules, understand.ts). */}
          <NewTripReset />
          <TellTrip nextIcon={<Icon name="chevronRight" size={18} className={s.nudge} />} micIcon={<Icon name="mic" size={20} />} />
          {ticketCities.length > 0 && <TicketJump cities={ticketCities} />}
        </div>
        <HeroArt lang={lang} />
      </section>

      {ticketCities.length > 0 && <HomeTickets cities={ticketCities} />}

      {/* Guides right after the suggested trips (06/12/2026, ux-critic + seo-critic): individual guides picked
          by search intent (HOME_GUIDES) in the same slider as the end of each guide, the cities as chips linking
          to their hubs (the hubs keep the home's links). Portuguese only for now. */}
      {lang === "pt" && guides.length > 0 && (
        <GuideSlider id="guias" title="Guias para a viagem" pages={guides} more={{ href: GUIDES_PATH, label: "Ver todos os guias" }} wide>
          <nav aria-label="Guias por cidade">
            <ul className={s.contentToc}>
              {footerAreas(false).map((a) => (
                <li key={a.href}>
                  <Link href={a.href}>{a.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </GuideSlider>
      )}

      {/* How it works and why trust it: one band (06/12/2026, ux-critic), three short trust items. */}
      <section className={s.howBand} aria-labelledby="como-funciona">
        <h2 id="como-funciona" className={s.h2}>
          {t.how.title}
        </h2>
        <div className={lang === "pt" ? s.howWithVideo : undefined}>
        {/* The video is in Portuguese: only on the Portuguese home. Tap to play, nothing loads before. */}
        {lang === "pt" && (
          <HowVideo src={HOW_VIDEO} label={t.how.video.label} describedBy="como-funciona-passos">
            <svg className={s.howCoverMap} viewBox="-12 -40 534.5 431.8" aria-hidden focusable="false">
              <path d={STATE} fill="#fff" stroke="#fff" strokeWidth={5} strokeLinejoin="round" />
              <path d={ISLAND} fill="#fff" stroke="#fff" strokeWidth={5} strokeLinejoin="round" />
              <path d={ROUTE} fill="none" stroke="#0b6fa4" strokeWidth={22} strokeLinecap="round" strokeDasharray="30 30" />
              <g transform="translate(162 -22) scale(2)">
                <path d={PIN} fill="#f08a1c" stroke="#fff" strokeWidth={7} strokeLinejoin="round" />
                <circle cx={50} cy={37} r={12.5} fill="#fff" />
              </g>
            </svg>
            <span className={s.howCoverTitle}>{t.how.video.cover}</span>
            <span className={s.howCoverPlay} aria-hidden>
              <svg viewBox="0 0 24 24" width="30" height="30">
                <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
              </svg>
            </span>
            <span className={s.howCoverTime} aria-hidden>
              {t.how.video.duration}
            </span>
          </HowVideo>
        )}
        <ol id="como-funciona-passos" className={s.howSteps}>
          {t.how.steps.map((step, i) => (
            <li key={step.title}>
              <span className={s.howNumber} aria-hidden>
                {i + 1}
              </span>
              <span>
                <strong className={s.howTitle}>{step.title}</strong>
                <span className={s.muted}>{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        </div>
        <h3 id="confianca">{t.trust.title}</h3>
        <ul className={s.trustList} aria-labelledby="confianca">
          {t.trust.items.map((item) => (
            <li key={item}>
              <Icon name="check" size={16} /> {item}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

