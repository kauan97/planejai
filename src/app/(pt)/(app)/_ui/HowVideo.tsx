"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import s from "../prototipo.module.css";

/**
 * "Veja como funciona" on the home (15/12/2026, tech lead): the video 02 cut for the site (no "link na bio" ending).
 * The cover is server-rendered markup passed as children (no image, nothing downloaded); the video is fetched only
 * after the tap, so the home's LCP and data use stay the same for whoever does not watch it.
 * ux-critic (15/12/2026): focus moves to the video on the swap, play() is called from the tap (autoplay can be refused,
 * the native controls stay), and the steps next to it are its text equivalent (`describedBy`).
 */
export function HowVideo({ src, label, describedBy, children }: { src: string; label: string; describedBy?: string; children: ReactNode }) {
  const [playing, setPlaying] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!playing) return;
    video.current?.focus();
    video.current?.play().catch(() => {});
  }, [playing]);
  if (playing) {
    return (
      // The captions are burned into the video (the voice is in them), so there is no separate text track.
      <video
        ref={video}
        className={s.howVideo}
        src={src}
        width={720}
        height={1280}
        controls
        playsInline
        preload="auto"
        tabIndex={-1}
        aria-label={label}
        aria-describedby={describedBy}
      />
    );
  }
  return (
    <button type="button" className={`${s.howVideo} ${s.howCover}`} onClick={() => setPlaying(true)} aria-label={label} aria-describedby={describedBy}>
      {children}
    </button>
  );
}
