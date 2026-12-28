import Link from "next/link";
import { IntentLink } from "./IntentLink";
import { localePath, type Lang } from "@/i18n/lang";
import { uiOf } from "@/i18n/server";
import { footerAreas, GUIDES_PATH } from "@/content/pages";
import { Logo } from "./Logo";
import { SocialLinks } from "./SocialLinks";
import { TellTripLink } from "./TellTripLink";
import { WhatsAppButton } from "./WhatsAppButton";
import { validNumber, type ContactText } from "./whatsapp";
import { WHATSAPP_NUMBER } from "@/app/site";
import s from "../prototipo.module.css";

/**
 * The site footer (06/12/2026, tech lead asked for a redesign of the two loose lines): brand + promise + social,
 * then link groups (guides by city with full names, planning, the fixed pages), and a bottom line with the OSM
 * credit the ODbL asks for. Server component, shared by the app and the content pages; the guides are in
 * Portuguese only, so the Spanish footer says so in the group title.
 */
export function SiteFooter({ lang }: { lang: Lang }) {
  const t = uiOf(lang).footer;
  const areas = footerAreas(false);
  const contact: ContactText = uiOf(lang).contact;
  const wa = validNumber(WHATSAPP_NUMBER) ? WHATSAPP_NUMBER : null;
  return (
    <footer className={s.siteFooter}>
      {/* The floating WhatsApp button lives here, the one piece both shells share (it hides itself on tool screens). */}
      {wa && <WhatsAppButton number={wa} text={contact} variant="floating" />}
      <div className={s.siteFooterInner}>
        <div className={s.footerBrand}>
          <IntentLink href={localePath(lang, "/")} className={s.logo} aria-label={uiOf(lang).chrome.home}>
            <Logo className={s.logoSvg} />
          </IntentLink>
          <p>{t.tagline}</p>
          <SocialLinks label={t.social} />
          {wa && <WhatsAppButton number={wa} text={contact} variant="footer" />}
        </div>
        <nav className={s.footerCols} aria-label={t.navLabel}>
          <div>
            <h2 className={s.footerTitle}>{t.byCity}</h2>
            <ul>
              {areas.map((a) => (
                <li key={a.href}>
                  <Link href={a.href} prefetch={false}>
                    {a.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={GUIDES_PATH} prefetch={false}>
                  {t.allGuides}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h2 className={s.footerTitle}>{t.plan}</h2>
            <ul>
              <li>
                {/* A clean form with "Me recomende" (09/12/2026): bare /planejar fell on the default destination, Floripa. */}
                <Link href={`${localePath(lang, "/planejar")}?destino=auto`} prefetch={false}>
                  {t.buildTrip}
                </Link>
              </li>
              {/* "Conte sua viagem" goes straight to the free-text box on the home (07/12/2026: it pointed at "/", which did
                  nothing on the home). Spanish has no free text yet (stage E4), so no item there. */}
              {lang === "pt" && (
                <li>
                  <TellTripLink>{t.tellTrip}</TellTripLink>
                </li>
              )}
            </ul>
          </div>
          <div>
            <h2 className={s.footerTitle}>Roteiro SC</h2>
            <ul>
              <li>
                <Link href="/sobre" prefetch={false}>
                  {t.about}
                </Link>
              </li>
              <li>
                <Link href={localePath(lang, "/creditos")} prefetch={false}>
                  {t.sources}
                </Link>
              </li>
              <li>
                <Link href="/privacidade" prefetch={false}>
                  {t.privacy}
                </Link>
              </li>
              <li>
                <Link href="/termos" prefetch={false}>
                  {t.terms}
                </Link>
              </li>
              <li>
                <Link href="/cadastre-seu-negocio" prefetch={false}>
                  {t.business}
                </Link>
              </li>
            </ul>
          </div>
        </nav>
      </div>
      <p className={s.footerBottom}>
        <span>
          {t.data}{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
            {t.osm}
          </a>
        </span>
        <span>© {new Date().getFullYear()} Roteiro SC</span>
      </p>
    </footer>
  );
}
