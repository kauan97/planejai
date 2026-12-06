"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import s from "../prototipo.module.css";

/**
 * Sends the browser on to the itinerary without reloading the page (router.replace: the app shell and the
 * skeleton stay; Back does not return to this hop). If the soft navigation has not happened after a few
 * seconds, a full one; and from 3 s a small real link for whoever is stuck (ux-critic, 06/12/2026).
 */
const STUCK_MS = 3000;
const HARD_MS = 5000;

export function OpenItinerary({ href, stuck }: { href: string; stuck: string }) {
  const router = useRouter();
  const [showLink, setShowLink] = useState(false);
  useEffect(() => {
    router.replace(href);
    const link = setTimeout(() => setShowLink(true), STUCK_MS);
    const hard = setTimeout(() => window.location.replace(href), HARD_MS);
    return () => {
      clearTimeout(link);
      clearTimeout(hard);
    };
  }, [href, router]);
  return showLink ? (
    <a className={`${s.link} ${s.tapTarget}`} href={href}>
      {stuck}
    </a>
  ) : null;
}
