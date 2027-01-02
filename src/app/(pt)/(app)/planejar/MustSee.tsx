"use client";

import { useEffect, useRef, useState } from "react";
import type { DestinationId } from "@/data/destinations";
import { catalogOf, type CatalogEntry } from "@/prototype/engine";
import { loadDestinationClient, loadExtrasClient } from "@/prototype/load-client";
import { extrasLoaded, isLoaded } from "@/prototype/registry";
import { MAX_REQUESTS as MAX_MUST } from "@/prototype/trip";
import { parkSuggestions } from "@/prototype/park-search";
import { useI18n } from "@/i18n/context";
import { strollName } from "@/prototype/text";
import { DESTINATIONS } from "@/data/destinations";
import { PlaceSearch } from "../_ui/PlaceSearch";
import s from "../toolStyles";


/**
 * "Tem algo que você não quer perder?": optional, under "Para onde?". The traveler names places (or a
 * neighborhood to stroll) and the engine builds the days around them (`quero` in the URL, anchors.ts).
 * The destination's places load on the first focus (the same file the "Montando" screen fetches).
 */
export function MustSee({ destino, value, onChange }: { destino: DestinationId | "auto"; value: string[]; onChange: (ids: string[]) => void }) {
  const { t } = useI18n();
  const M = t.planner.must;
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(() => (destino !== "auto" && isLoaded(destino) ? catalogOf(destino) : null));
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState<string | null>(null);

  // Loads in the background as soon as the card shows: it is the same file the next screens need
  // (cached, immutable), and the search must answer on the first keystroke.
  useEffect(() => {
    setCatalog(destino !== "auto" && isLoaded(destino) ? catalogOf(destino) : null);
    setFailed(false);
    if (destino === "auto") return;
    let alive = true;
    loadDestinationClient(destino).then(
      () => alive && setCatalog(catalogOf(destino)),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [destino]);

  const byId = new Map((catalog ?? []).map((e) => [e.id, e]));
  const { lang } = useI18n();
  const nameOf = (id: string) => {
    const e = byId.get(id);
    return !e ? "…" : e.stroll && destino !== "auto" ? strollName(lang, e.name, DESTINATIONS[destino].shortName) : e.name;
  };
  const parks = parkSuggestions(catalog ?? []).filter((e) => !value.includes(e.id));
  const searchRef = useRef<HTMLInputElement>(null);
  const [said, setSaid] = useState("");
  // Closed by default: one line under "Para onde?", so the required fields stay in view. Open once used.
  const [open, setOpen] = useState(value.length > 0);
  // Search-only places (Overture, Foursquare: the pizzeria nobody mapped) load once the search is open.
  useEffect(() => {
    if (!open || !catalog || destino === "auto" || extrasLoaded(destino)) return;
    const id = destino;
    let alive = true;
    loadExtrasClient(id).then(
      () => alive && setCatalog(catalogOf(id)),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [open, catalog, destino]);
  const remove = (id: string) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const name = nameOf(id);
    setLeaving(id);
    setTimeout(() => {
      setLeaving(null);
      onChange(value.filter((x) => x !== id));
      setSaid(M.removed(name));
      // The button left the page with its chip: focus goes back to the search.
      requestAnimationFrame(() => searchRef.current?.focus());
    }, reduced ? 0 : 180);
  };

  if (!open)
    return (
      <button
        type="button"
        className={`${s.mustOpen} ${s.enter}`}
        aria-expanded={false}
        aria-controls="nao-perder-corpo"
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => searchRef.current?.focus());
        }}
      >
        <span className={s.mustPlus} aria-hidden>
          +
        </span>
        <span>
          <strong>{M.title}</strong>
          <span className={s.mustOptional}>{M.optional}</span>
        </span>
      </button>
    );

  return (
    <div id="nao-perder-corpo" tabIndex={-1} className={`${s.card} ${s.stackSm} ${s.mustCard}`} role="group" aria-labelledby="nao-perder">
      <div>
        <span id="nao-perder" className={s.label}>
          {M.title}
        </span>
        <p className={`${s.small} ${s.mustOptional}`} style={{ margin: "2px 0 0" }}>
          {M.how}
        </p>
      </div>
      {destino === "auto" ? (
        <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
          {M.auto}
        </p>
      ) : (
        <>
          {value.length > 0 && (
            <ul className={s.mustChips} aria-label={M.chosen}>
              {value.map((id) => (
                <li key={id} className={leaving === id ? s.mustLeaving : undefined}>
                  <span>{nameOf(id)}</span>
                  <button type="button" onClick={() => remove(id)} aria-label={M.remove(nameOf(id))}>
                    <span aria-hidden>×</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {value.length < MAX_MUST ? (
            <>
            <PlaceSearch
              label={M.search}
              hideLabel
              hint={parks.length > 0 ? "" : M.examples}
              inputRef={searchRef}
              placeholder={failed ? M.failed : M.placeholder}
              catalog={catalog ?? []}
              filter={(e) => !value.includes(e.id)}
              onPick={(e) => {
                onChange([...value, e.id]);
                setSaid(M.added(e.stroll ? strollName(lang, e.name, DESTINATIONS[destino].shortName) : e.name));
              }}
            />
            {parks.length > 0 && (
              <div className={s.mustParks} role="group" aria-labelledby="nao-perder-parques">
                <span id="nao-perder-parques" className={`${s.small} ${s.muted}`}>
                  {M.parks}
                </span>
                {parks.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    aria-label={t.add.pick(e.name)}
                    onClick={() => {
                      onChange([...value, e.id]);
                      setSaid(M.added(e.name));
                      // The chip leaves the row: focus goes to the card, not to the search, which would open the phone's keyboard.
                      requestAnimationFrame(() => document.getElementById("nao-perder-corpo")?.focus({ preventScroll: true }));
                    }}
                  >
                    <span aria-hidden>+</span> {e.name}
                  </button>
                ))}
              </div>
            )}
            </>
          ) : (
            <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
              {M.max(MAX_MUST)}
            </p>
          )}
        </>
      )}
      <p className={s.srOnly} role="status" aria-live="polite">
        {said}
      </p>
    </div>
  );
}
