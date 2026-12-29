"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal, flushSync } from "react-dom";
import { useI18n } from "@/i18n/context";
import s from "../toolStyles";
import { arrivedWithPass, consumePass, dropPass, makePass, track, VIA_KEY } from "../_ui/track";
import { alreadyRated, FeedbackBox, signalEngaged } from "./FeedbackBox";
import {
  prepareShortLink,
  requestShortCode,
  shortShareUrl,
} from "./short-link";
import { shareQuery } from "@/prototype/share-query";
import { chromeIntent, inAppBrowser, ownLink, type InApp } from "./in-app";

/** A "Baixar PDF" elsewhere on the page (the end of the last day) asks for the same print as the bar's button. */
export const PDF_EVENT = "roteirosc:pdf";

const viaNow = () => {
  try {
    return sessionStorage.getItem(VIA_KEY);
  } catch {
    return null;
  }
};

/**
 * The link others get: "só para ver" (ver=1), without this device's saved-trip id, through /r so the
 * WhatsApp preview shows the city and the days (shared-link.tsx). `via` counts where visits come from.
 */
export function viewLink(via: "wa" | "link" | "pdf"): string {
  const url = new URL(window.location.href);
  url.pathname = url.pathname.replace(/\/roteiro$/, "/r");
  url.search = shareQuery(url.searchParams, via);
  return url.toString();
}

/**
 * The itinerary's "used it" signal (FeedbackBox) re-renders the whole itinerary: ~1 s on a slow phone. It goes
 * after the button has shown its state (tech lead, 23/12/2026: "Copiar link" looked frozen for 2 s).
 */
const signalLater = (sinal: Parameters<typeof signalEngaged>[0]) => setTimeout(() => signalEngaged(sinal), 0);

const destinoNow = () =>
  new URLSearchParams(window.location.search).get("destino") ?? "florianopolis";

/**
 * Two actions only: "Baixar PDF" and "Compartilhar". On phones the native share sheet already has
 * WhatsApp; where there is none (most desktops), a small menu offers "Copiar link" and WhatsApp.
 */
export function Actions({
  title,
  icons,
}: {
  title: string;
  icons: {
    download: ReactNode;
    share: ReactNode;
    check: ReactNode;
    whatsapp: ReactNode;
    loader: ReactNode;
  };
}) {
  const [copied, setCopied] = useState(false);
  const [copying, setCopying] = useState(false);
  const shareBtn = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [printTried, setPrintTried] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [waUrl, setWaUrl] = useState<string | null>(null);
  // Inside Instagram, Facebook or TikTok window.print() is ignored: the button explains instead (in-app.ts).
  const [inApp, setInApp] = useState<InApp | null>(null);
  const [ownCopied, setOwnCopied] = useState(false);
  const A = useI18n().t.actions;
  // Came from "Abrir no Chrome": the PDF is what they came for, so it is offered on top, at once (26/12/2026).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    dropPass();
    if (arrivedWithPass() && !inAppBrowser(navigator.userAgent)) setReady(true);
  }, []);
  // A PDF counts when the print dialog opens (26/12/2026; since 20/12 every tap counted, even inside Instagram, where
  // nothing is downloaded: those are "pdf-app" now). beforeprint counts only Ctrl+P / the browser menu, so the
  // button's own dialog is not counted twice.
  const fromButton = useRef(false);
  const asked = useRef(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    const onPrint = () => {
      if (fromButton.current) fromButton.current = false;
      else track("pdf", destinoNow());
    };
    window.addEventListener("beforeprint", onPrint);
    return () => window.removeEventListener("beforeprint", onPrint);
  }, []);

  // Short link + QR code first (max ~1.5 s), then the print dialog once the layout has painted.
  const printPdf = async () => {
    if (preparing) return;
    setPrintTried(true);
    setReady(false);
    consumePass();
    const app = inAppBrowser(navigator.userAgent);
    if (app) {
      track("pdf-app", destinoNow());
      setInApp(app);
      return;
    }
    fromButton.current = true;
    // The button says "Preparando" at once (only this button renders), then the itinerary hears of it.
    flushSync(() => setPreparing(true));
    signalLater("pdf");
    await prepareShortLink();
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    setPreparing(false);
    track("pdf", destinoNow());
    window.print();
    // Back from the print dialog, with the itinerary just read: the moment to ask (28/12/2026). Once per page.
    if (!asked.current && !alreadyRated() && new URLSearchParams(window.location.search).get("ver") !== "1") {
      asked.current = true;
      setAsk(true);
    }
  };
  const printRef = useRef(printPdf);
  useEffect(() => {
    printRef.current = printPdf;
  });
  useEffect(() => {
    const onAsk = () => void printRef.current();
    window.addEventListener(PDF_EVENT, onAsk);
    return () => window.removeEventListener(PDF_EVENT, onAsk);
  }, []);

  // Short link (/r/<code>) when it is ready in time: the request starts when the finger touches the button or
  // the menu opens, and the tap never waits more than ~0.6 s (Safari drops the share sheet after a long wait).
  const share = async () => {
    if (navigator.share) {
      if (sharing) return;
      track("compartilhar", destinoNow());
      // Up to ~0.6 s for the short link: the button shows it is working instead of looking frozen.
      flushSync(() => setSharing(true));
      const url = (await shortShareUrl("link")) ?? viewLink("link");
      setSharing(false);
      await navigator.share({ title, url }).catch(() => {});
      signalLater("share");
      return;
    }
    if (!menu) {
      setWaUrl(null);
      requestShortCode();
      // Fills the WhatsApp link ahead, since the anchor's href has to be ready when it is clicked.
      void shortShareUrl("wa", 1500).then((url) => setWaUrl(url));
    }
    setMenu((open) => !open);
  };
  // "Copiar link" waits for the short link (up to ~1.5 s): a spinner says so (tech lead, 06/12/2026). Closing
  // the menu gives focus back to "Compartilhar" without scrolling, so the page never jumps.
  const copy = async () => {
    if (copying || copied) return;
    // The spinner paints at once (only this button renders); the itinerary hears of it after the copy.
    flushSync(() => setCopying(true));
    track("compartilhar", destinoNow());
    const url = (await shortShareUrl("link", 1500)) ?? viewLink("link");
    await navigator.clipboard?.writeText(url).catch(() => {});
    flushSync(() => {
      setCopying(false);
      setCopied(true);
    });
    signalLater("share");
    setTimeout(() => {
      setCopied(false);
      setMenu(false);
      shareBtn.current?.focus({ preventScroll: true });
    }, 1500);
  };

  // The person's own link (with this device's state), to paste in the phone's browser.
  const copyOwn = async () => {
    track("copiar-link", destinoNow());
    await navigator.clipboard?.writeText(ownLink(window.location.href, viaNow())).catch(() => {});
    setOwnCopied(true);
    setTimeout(() => setOwnCopied(false), 2500);
  };

  return (
    <div className={`${s.actions} ${s.itineraryActions}`}>
      {/* The code request starts when the finger touches the button (product-critic, 06/12/2026): by the click it is
          usually there, so the print dialog opens almost at once (Safari is touchy about a late print()). */}
      <button
        type="button"
        className={s.btn}
        data-tour="pdf"
        onClick={printPdf}
        onPointerDown={() => void requestShortCode()}
        onFocus={() => void requestShortCode()}
        title={A.pdfTitle}
        aria-disabled={preparing}
      >
        {icons.download}
        {preparing ? A.pdfPreparing : A.pdf}
      </button>
      <div className={s.shareWrap}>
        <button
          ref={shareBtn}
          type="button"
          className={`${s.btnSoft} ${s.fill}`}
          onPointerDown={() => void requestShortCode()}
          onFocus={() => void requestShortCode()}
          onClick={share}
          aria-expanded={menu}
          aria-haspopup="menu"
          aria-busy={sharing}
        >
          {sharing ? <span className={s.spinIcon} aria-hidden>{icons.loader}</span> : icons.share}
          {sharing ? A.copying : A.share}
        </button>
        {menu && (
          <div className={s.shareMenu} role="menu">
            <button
              type="button"
              role="menuitem"
              onClick={copy}
              aria-live="polite"
              aria-busy={copying}
            >
              <span className={copying ? s.spinIcon : undefined} aria-hidden>
                {copied ? icons.check : copying ? icons.loader : icons.share}
              </span>
              {copied ? A.copied : copying ? A.copying : A.copy}
            </button>
            <a
              role="menuitem"
              href="https://wa.me/"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                // Built on click: the link carries the current state of the trip.
                e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${title}\n${waUrl ?? viewLink("wa")}`)}`;
                track("compartilhar", destinoNow());
                signalLater("share");
                setMenu(false);
              }}
            >
              {icons.whatsapp} {A.whatsapp}
            </a>
          </div>
        )}
      </div>
      {/* Only after the first tap (tech lead, 24/12/2026: the bar hid the itinerary): there when they come back from the
          print dialog, which is when "Salvar como PDF" is the help they need. */}
      {printTried && (
        <p className={s.printHint} role="status">
          {A.printHint}
        </p>
      )}
      {ask &&
        createPortal(
          <FeedbackBox
            destino={destinoNow()}
            dias={Number(new URLSearchParams(window.location.search).get("dias")) || undefined}
            via="tela"
            sinal="pdf"
            onClose={() => setAsk(false)}
          />,
          document.querySelector(`.${s.shell}`) ?? document.body,
        )}
      {ready &&
        createPortal(
          <div className={`${s.pdfReady} ${s.noPrint}`} role="region" aria-label={A.ready}>
            <strong role="status">{A.ready}</strong>
            <button type="button" className={s.btn} onClick={printPdf}>
              {icons.download} {A.pdf}
            </button>
            <button type="button" className={s.pdfReadyClose} aria-label={A.readyClose} onClick={() => { setReady(false); consumePass(); }}>
              ×
            </button>
          </div>,
          document.querySelector(`.${s.shell}`) ?? document.body,
        )}
      {/* A sheet over the page, not an inline note: the inline one went unnoticed (tech lead, 20/12/2026). */}
      {inApp &&
        createPortal(
          <div className={s.inAppLayer} onClick={() => setInApp(null)}>
            {!inApp.android || inApp.app === "Instagram" ? (
              <div className={s.inAppArrow} aria-hidden>
                <span>⋯</span>
              </div>
            ) : null}
            <div
              className={s.inAppSheet}
              role="dialog"
              aria-modal="true"
              aria-labelledby="inapp-title"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.key === "Escape" && setInApp(null)}
            >
              <span className={s.inAppIcon} aria-hidden>
                {icons.download}
              </span>
              <strong id="inapp-title">{A.inAppTitle(inApp.app)}</strong>
              <p>{inApp.android ? A.inAppAndroid : A.inAppIos}</p>
              <div className={s.inAppRow}>
                {inApp.android && (
                  <a
                    className={s.btn}
                    href={chromeIntent(window.location.href, { pass: makePass(), via: viaNow() })}
                    onClick={() => track("abrir-chrome", destinoNow())}
                  >
                    {A.openChrome}
                  </a>
                )}
                <button
                  type="button"
                  className={inApp.android ? s.btnSoft : s.btn}
                  onClick={copyOwn}
                  aria-live="polite"
                  ref={(el) => el?.focus({ preventScroll: true })}
                >
                  {ownCopied ? icons.check : icons.share}
                  {ownCopied ? A.ownCopied : A.copyOwn}
                </button>
                <button
                  type="button"
                  className={s.inAppClose}
                  onClick={() => setInApp(null)}
                >
                  {A.inAppClose}
                </button>
              </div>
            </div>
          </div>,
          // Inside .shell (the design tokens live there) but out of any transformed ancestor, so `fixed` is the screen.
          document.querySelector(`.${s.shell}`) ?? document.body,
        )}
    </div>
  );
}
