import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { BackButton, ThemeToggle, TripsLink } from "./_ui/AppChrome";
import { Icon, IconSprite } from "./_ui/Icon";
import s from "./prototipo.module.css";

// Prototype for UX validation: never indexed, never linked from public pages.
export const metadata: Metadata = {
  title: "Protótipo",
  robots: { index: false, follow: false, nocache: true },
};

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  return (
    <div className={s.shell}>
      <IconSprite />
      <div className={s.backdrop} aria-hidden />
      <header className={s.appBar}>
        <div className={s.appBarInner}>
          <BackButton icon={<Icon name="arrowLeft" size={20} />} />
          <Link href="/prototipo" className={s.logo} aria-label="Planejaí, início" transitionTypes={["back"]}>
            Planeja<b>í</b>
          </Link>
          <span className={s.spacer} />
          <span className={s.pill} title="Lugares e clima reais; preços são valores de exemplo">
            Protótipo
          </span>
          <TripsLink icon={<Icon name="bookmark" size={20} />} />
          <ThemeToggle sun={<Icon name="sun" size={20} />} moon={<Icon name="moon" size={20} />} />
        </div>
      </header>
      {/* Screen transitions: forward slides left, back slides right, anything else cross-fades. */}
      <ViewTransition default={{ forward: "vt-forward", back: "vt-back", swap: "none", default: "vt-fade" }}>
        <main className={s.main}>{children}</main>
      </ViewTransition>
      <footer className={s.footer}>
        Lugares e mapa: ©{" "}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
          colaboradores do OpenStreetMap
        </a>{" "}
        (ODbL) e{" "}
        <a href="https://overturemaps.org" target="_blank" rel="noopener">
          Overture Maps Foundation
        </a>{" "}
        (CDLA-Permissive-2.0) · Clima: <a href="https://open-meteo.com/">Open-Meteo</a> (CC BY 4.0) · Fotos: Wikimedia Commons, crédito em cada foto · Pôr do sol: cálculo
        astronômico (NOAA). Preços são valores de exemplo, não cotações.
      </footer>
    </div>
  );
}
