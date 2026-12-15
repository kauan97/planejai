"use client";

import { useEffect, useState, type ReactNode } from "react";
import { guideVote, isGuideSaved, setGuideVote, toggleSavedGuide, type GuideVote } from "@/prototype/saved-guides";
import { isInternal } from "../../(app)/_ui/track";
import s from "../../(app)/prototipo.module.css";

type Icons = { like: ReactNode; dislike: ReactNode; save: ReactNode; share: ReactNode; link: ReactNode; whatsapp: ReactNode };

/** Anonymous count in D1 (like, dislike, share); never the person, never the saved list. */
function count(path: string, kind: "like" | "dislike" | "share") {
  if (isInternal()) return;
  try {
    navigator.sendBeacon?.("/api/guia", new Blob([JSON.stringify({ path, kind })], { type: "text/plain" }));
  } catch {}
}

/**
 * "Este guia ajudou?" at the end of a guide or place page (06/12/2026, tech lead): like / dislike (one of the
 * two, kept on the device so it shows again on the next visit), save (only on this device, listed in "Minhas
 * viagens") and share (copy the link or send it on WhatsApp). Small island; icons come rendered from
 * the server (content pages have no sprite). Rendered "off" on the server; the device state comes on mount.
 */
export function GuideActions({ path, title, icons }: { path: string; title: string; icons: Icons }) {
  const [vote, setVote] = useState<GuideVote | null>(null);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    setVote(guideVote(path));
    setSaved(isGuideSaved(path));
  }, [path]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 4000);
    return () => clearTimeout(t);
  }, [note]);

  const onVote = (v: GuideVote) => {
    const next = vote === v ? null : v;
    setVote(next);
    setGuideVote(path, next);
    if (next) {
      count(path, next);
      setNote(next === "like" ? "Que bom! Obrigado pelo retorno." : "Obrigado. Vamos usar isso para melhorar o guia.");
    } else setNote("");
  };

  const onSave = () => {
    const now = toggleSavedGuide(path, title);
    setSaved(now);
    setNote(now ? "Guia salvo neste aparelho, em Minhas viagens." : "Guia removido dos salvos.");
  };

  // Share (tech lead, 06/12/2026): two clear choices, copy the link or send it on WhatsApp.
  const url = () => `${location.origin}${path}`;
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      count(path, "share");
      setNote("Link copiado.");
      setSharing(false);
    } catch {
      setNote(url());
    }
  };
  const onWhatsApp = () => {
    count(path, "share");
    setSharing(false);
  };

  return (
    <section className={s.guideActions} aria-label="Avaliar e compartilhar este guia">
      <p className={s.guideActionsTitle}>Este guia ajudou?</p>
      <div className={s.guideActionsRow}>
        <button type="button" className={s.guideAction} aria-pressed={vote === "like"} aria-label="Gostei" title="Gostei" onClick={() => onVote("like")}>
          {icons.like}
        </button>
        <button type="button" className={s.guideAction} aria-pressed={vote === "dislike"} aria-label="Não gostei" title="Não gostei" onClick={() => onVote("dislike")}>
          {icons.dislike}
        </button>
        <button type="button" className={s.guideAction} aria-pressed={saved} aria-label={saved ? "Salvo neste aparelho" : "Salvar neste aparelho"} title={saved ? "Salvo" : "Salvar"} onClick={onSave}>
          {icons.save}
        </button>
        <button type="button" className={s.guideAction} aria-label="Compartilhar" title="Compartilhar" aria-expanded={sharing} aria-controls="compartilhar-guia" onClick={() => setSharing((v) => !v)}>
          {icons.share}
        </button>
      </div>
      {sharing && (
        <div id="compartilhar-guia" className={s.guideShare}>
          <button type="button" className={s.guideShareBtn} onClick={onCopy}>
            {icons.link}
            Copiar link
          </button>
          <a
            className={s.guideShareBtn}
            href={`https://wa.me/?text=${encodeURIComponent(`${title} ${typeof location === "undefined" ? path : url()}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onWhatsApp}
          >
            {icons.whatsapp}
            WhatsApp
          </a>
        </div>
      )}
      <p className={s.guideActionsNote} role="status">
        {note}
      </p>
    </section>
  );
}
