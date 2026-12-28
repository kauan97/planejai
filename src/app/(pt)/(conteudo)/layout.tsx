import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import { Logo } from "../(app)/_ui/Logo";
import { GUIDES_PATH } from "@/content/pages";
import s from "../(app)/prototipo.module.css";
import { SiteFooter } from "../(app)/_ui/SiteFooter";
import { SavedLink, ThemeButton } from "../(app)/_ui/AppChrome";
import { IntentLink } from "../(app)/_ui/IntentLink";
import { InlineIcon } from "../(app)/_ui/Icon";
import { HashGlide } from "./HashGlide";
import { NavPending } from "../(app)/_ui/NavPending";

/**
 * Content pages: server-rendered and light (no app chrome; small islands only: theme, slider arrows,
 * HashGlide). Same look as the app:
 * logo home, a link to the planner, and the site footer.
 */
export default function ContentLayout({ children }: { children: ReactNode }) {
  // Covers and city photos from Unsplash are hotlinked (its API terms forbid re-hosting): open the
  // connection early, the first photo is the LCP (seo-critic 06/12/2026).
  preconnect("https://images.unsplash.com");
  return (
    <div className={s.shell}>
      <div className={s.backdrop} aria-hidden />
      <header className={`${s.appBar} ${s.contentBar}`}>
        <div className={s.appBarInner}>
          <IntentLink href="/" className={s.logo} aria-label="Roteiro SC, início">
            <Logo className={s.logoSvg} />
          </IntentLink>
          <span className={s.spacer} />
          <IntentLink href={GUIDES_PATH} className={s.navLink} aria-label="Guias de viagem de SC">
            {/* Inline (no sprite here: content pages ship only what they use). Lucide "book-open", ISC. */}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
              <path d="M12 7v14" />
              <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
            </svg>
            <span className={s.navLinkText}>Guias</span>
          </IntentLink>
          {/* No "ES" here: no content page has a Spanish version yet (tech lead, 06/12/2026: the language
              button only where a translation exists; the theme button everywhere). */}
          <SavedLink icon={<InlineIcon name="bookmark" size={20} />} href="/viagens" title="Minhas viagens" label="Minhas viagens ({n})" />
          <ThemeButton
            sun={<InlineIcon name="sun" size={20} />}
            moon={<InlineIcon name="moon" size={20} />}
            labels={{ toLight: "Usar tema claro", toDark: "Usar tema escuro", lightTitle: "Tema claro", darkTitle: "Tema escuro" }}
          />
          {/* Below 440 px the label shortens to "Montar": with "Minhas viagens" (only shown once something is saved)
              the full label was cut off on an iPhone (07/12/2026). The link keeps the full name. */}
          <IntentLink href="/planejar" className={`${s.btn} ${s.contentNavCta}`} aria-label="Montar roteiro">
            <span className={s.ctaLong}>Montar roteiro</span>
            <span className={s.ctaShort} aria-hidden>
              Montar
            </span>
          </IntentLink>
        </div>
      </header>
      <HashGlide />
      <main className={s.main}>
        <NavPending label="Carregando a página">{children}</NavPending>
      </main>
      <SiteFooter lang="pt" />
    </div>
  );
}
