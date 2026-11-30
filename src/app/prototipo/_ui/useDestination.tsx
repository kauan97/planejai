"use client";

import { useEffect, useState } from "react";
import type { DestinationId } from "@/data/destinations";
import { loadDestinationClient, loadOriginClient } from "@/prototype/load-client";
import { isLoaded } from "@/prototype/registry";
import { normalizeOriginId, originById } from "@/prototype/origins";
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
  return state;
}

/** Only the origin's state shard (a few KB): the "Montando" screen shows the distance with it. */
export function useOriginReady(de: string): boolean {
  const origin = normalizeOriginId(de);
  const [ready, setReady] = useState(() => originById(origin) !== null);
  useEffect(() => {
    let alive = true;
    setReady(originById(origin) !== null);
    loadOriginClient(origin)
      .then(() => alive && setReady(true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [origin]);
  return ready;
}

/** After this, a slow connection gets a word and a way out instead of an endless skeleton. */
const SLOW_MS = 8000;

/**
 * While the data arrives (usually already cached by the "Montando" screen): the shape of the screen
 * with fixed heights, so nothing jumps when it comes in.
 */
export function DestinationLoading({ text, shape }: { text: string; shape: "itinerary" | "versions" }) {
  const [slow, setSlow] = useState(false);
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
          <span>A conexão está lenta. Ainda estou {text.toLowerCase().replace(/…$/, "")}.</span>
          <button type="button" className={s.btnSoft} onClick={() => window.location.reload()}>
            Tentar de novo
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
  return (
    <div className={`${s.card} ${s.stack}`}>
      <Mascot mood="thinking" size={40}>
        Não consegui baixar os dados da viagem. Confira a conexão e tente de novo.
      </Mascot>
      <button type="button" className={s.btn} onClick={() => window.location.reload()}>
        Tentar de novo
      </button>
    </div>
  );
}
