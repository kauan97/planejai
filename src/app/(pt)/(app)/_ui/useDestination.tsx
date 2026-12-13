"use client";

import { useEffect, useState } from "react";
import type { DestinationId } from "@/data/destinations";
import { loadDestinationClient, loadOriginClient } from "@/prototype/load-client";
import { isLoaded } from "@/prototype/registry";
import { normalizeOriginId, originById } from "@/prototype/origins";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";
import { Mascot } from "./Mascot";

export type DestinationState = "ready" | "loading" | "failed";

/**
 * Loads, in the browser, what the engine reads: the destination data and the state shard of the
 * origin (static assets, cached forever). Usually both are already here (planner, "Montando").
 */
export function useDestinationReady(destino: DestinationId, de: string): DestinationState {
  const origin = normalizeOriginId(de);
  const ready = () => isLoaded(destino) && originById(origin) !== null;
  const [state, setState] = useState<DestinationState>(() => (ready() ? "ready" : "loading"));
  useEffect(() => {
    let alive = true;
    setState(ready() ? "ready" : "loading");
    Promise.all([loadDestinationClient(destino), loadOriginClient(origin)])
      .then(() => alive && setState("ready"))
      .catch(() => alive && setState("failed"));
    return () => {
      alive = false;
    };
  }, [destino, origin]);
  // Another city on the same screen ("Trocar por…", the second option of "Me recomende"): this render comes before
  // the effect, with the old "ready", and the engine would throw without the new city's data (13/12/2026).
  return state === "ready" && !ready() ? "loading" : state;
}

/** Only the origin's state shard (a few KB): "Montando" shows the distance, and "Me recomende" compares costs, with it. */
export function useOriginState(de: string): DestinationState {
  const origin = normalizeOriginId(de);
  const [state, setState] = useState<DestinationState>(() => (originById(origin) !== null ? "ready" : "loading"));
  useEffect(() => {
    let alive = true;
    setState(originById(origin) !== null ? "ready" : "loading");
    loadOriginClient(origin)
      .then(() => alive && setState("ready"))
      .catch(() => alive && setState("failed"));
    return () => {
      alive = false;
    };
  }, [origin]);
  return state === "ready" && originById(origin) === null ? "loading" : state;
}

/** After this, a slow connection gets a word and a way out instead of an endless skeleton. */
const SLOW_MS = 8000;

/**
 * While the data arrives (usually already cached by the "Montando" screen): the shape of the screen
 * with fixed heights, so nothing jumps when it comes in.
 */
export function DestinationLoading({ text, shape }: { text: string; shape: "itinerary" | "versions" }) {
  const [slow, setSlow] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  const blocks = shape === "itinerary" ? [56, 140, 220, 220, 180] : [80, 260, 260, 260];
  return (
    <div className={s.skeleton} aria-busy="true">
      <p className={s.srOnly} role="status">
        {text}
      </p>
      {slow && (
        <div className={`${s.card} ${s.stack}`} role="alert">
          <span>{t.loading.slow(text)}</span>
          <button type="button" className={s.btnSoft} onClick={() => window.location.reload()}>
            {t.common.retry}
          </button>
        </div>
      )}
      {blocks.map((h, i) => (
        <div key={i} className={s.skeletonBlock} style={{ height: h }} aria-hidden />
      ))}
    </div>
  );
}

export function DestinationFailed() {
  const { t } = useI18n();
  return (
    <div className={`${s.card} ${s.stack}`}>
      <Mascot mood="thinking" size={40}>
        {t.loading.failed}
      </Mascot>
      <button type="button" className={s.btn} onClick={() => window.location.reload()}>
        {t.common.retry}
      </button>
    </div>
  );
}
