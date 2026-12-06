import Link from "next/link";
import type { ReactNode } from "react";
import { preconnect } from "react-dom";
import { LogoMark } from "../(app)/_ui/Logo";
import { footerAreas, GUIDES_PATH } from "@/content/pages";
import s from "../(app)/prototipo.module.css";
import { SocialLinks } from "../(app)/_ui/SocialLinks";
import { ThemeButton } from "../(app)/_ui/AppChrome";
import { InlineIcon } from "../(app)/_ui/Icon";

/**
 * Content pages: server-rendered and light (no app chrome, no client islands). Same look as the app:
 * logo home, a link to the planner, and the one-line credits footer.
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
          <Link href="/" className={s.logo} aria-label="Roteiro SC, início">
            <LogoMark className={s.logoMark} />
            <span>
              Roteiro <b>SC</b>
            </span>
          </Link>
          <span className={s.spacer} />
          <Link href={GUIDES_PATH} className={s.navLink} aria-label="Guias de viagem de SC">
            {/* Inline (no sprite here: content pages ship only what they use). Lucide "book-open", ISC. */}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
              <path d="M12 7v14" />
              <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
            </svg>
            <span className={s.navLinkText}>Guias</span>
          </Link>
          {/* No "ES" here: no content page has a Spanish version yet (tech lead, 06/12/2026: the language
              button only where a translation exists; the theme button everywhere). */}
          <ThemeButton
            sun={<InlineIcon name="sun" size={20} />}
            moon={<InlineIcon name="moon" size={20} />}
            labels={{ toLight: "Usar tema claro", toDark: "Usar tema escuro", lightTitle: "Tema claro", darkTitle: "Tema escuro" }}
          />
          <Link href="/planejar" className={`${s.btnSoft} ${s.contentNavCta}`}>
            Montar roteiro
          </Link>
        </div>
      </header>
      <main className={s.main}>{children}</main>
      <footer className={s.footer}>
        Dados{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
          © OpenStreetMap
        </a>{" "}
        · <Link href="/creditos">Fontes e créditos</Link>
        {" "}
        · <Link href={GUIDES_PATH}>Guias</Link> · <Link href="/sobre">Sobre</Link> · <Link href="/privacidade">Privacidade</Link> · <Link href="/termos">Termos</Link>
        <SocialLinks label={(n) => `Roteiro SC no ${n}`} />
        <span className={s.footerAreas}>
          Guias:{" "}
          {footerAreas().map((a, i) => (
            <span key={a.href}>
              {i > 0 && " · "}
              <Link href={a.href} prefetch={false}>
                {a.label}
              </Link>
            </span>
          ))}
        </span>
      </footer>
    </div>
  );
}
