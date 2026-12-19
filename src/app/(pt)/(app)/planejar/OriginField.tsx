"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { loadOriginClient, loadOriginIndexClient, locateOriginClient } from "@/prototype/load-client";
import { DEFAULT_ORIGIN, isOriginIndexLoaded, originById, originLabel, originLabelById, searchOrigins, type OriginHit } from "@/prototype/origins";
import { useI18n } from "@/i18n/context";
import s from "../prototipo.module.css";

const MAX_RESULTS = 8;

/**
 * "Saindo de": every Brazilian municipality plus a few foreign cities, as an ARIA 1.2 combobox
 * (input + listbox, ↑ ↓ Enter Esc) without a library. The search index (~55 KB gzip, cached
 * forever) loads when the form opens; picking a city prefetches its state shard for the engine.
 */
export function OriginField({ value, onChange, locateIcon }: { value: string; onChange: (id: string) => void; locateIcon: ReactNode }) {
  const id = useId();
  const listId = `${id}-list`;
  const [ready, setReady] = useState(isOriginIndexLoaded);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState<string | null>(null); // null = not typing: show the chosen city
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [, setShardTick] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const { t: T, lang } = useI18n();
  const O = T.origin;

  useEffect(() => {
    let alive = true;
    setFailed(false);
    loadOriginIndexClient()
      .then(() => alive && setReady(true))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [attempt]);
  // The state shard (a few KB) usually arrives before the index: it already names the chosen city.
  useEffect(() => {
    loadOriginClient(value)
      .then(() => setShardTick((n) => n + 1))
      .catch(() => {});
  }, [value]);

  const fromShard = originById(value);
  const label = originLabelById(value, lang) ?? (fromShard ? originLabel(fromShard, lang) : value === DEFAULT_ORIGIN ? O.defaultLabel : "");
  const results: OriginHit[] = query && ready ? searchOrigins(query, MAX_RESULTS, lang) : [];
  const open = query !== null && query.trim().length > 0 && ready;

  const pick = (hit: OriginHit, byPointer = false) => {
    onChange(hit.id);
    setQuery(null);
    setGeoError(null);
    setAnnounce(O.picked(hit.name, hit.region));
    // Touch or mouse: close the keyboard so the rest of the form shows. Keyboard users keep focus.
    if (byPointer) input.current?.blur();
  };

  const locate = () => {
    if (!("geolocation" in navigator)) return setGeoError(O.noGeo);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        locateOriginClient(pos.coords.latitude, pos.coords.longitude)
          .then((origin) => {
            if (origin) {
              onChange(origin.id);
              setQuery(null);
              setGeoError(null);
              setAnnounce(O.located(originLabel(origin, lang)));
            } else setGeoError(O.outside);
          })
          .catch(() => setGeoError(O.loadFailed))
          .finally(() => setLocating(false));
      },
      () => {
        setLocating(false);
        setGeoError(O.denied);
      },
      { maximumAge: 600_000, timeout: 8000 },
    );
  };

  return (
    <div className={`${s.card} ${s.field} ${s.enter} ${s.comboCard}`} style={{ ["--i" as string]: 1 }}>
      <label className={s.label} htmlFor={id}>
        {O.label}
      </label>
      <div className={s.combo}>
        <input
          ref={input}
          id={id}
          className={s.input}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={failed ? O.failedPlaceholder : ready ? O.placeholder : O.loading}
          value={query ?? label}
          onFocus={(e) => {
            e.currentTarget.select();
            // Phones: bring the field up so the list is not hidden behind the keyboard (only when it is low on screen).
            const el = e.currentTarget;
            if (window.matchMedia("(max-width: 720px)").matches && el.getBoundingClientRect().top > window.innerHeight * 0.3) {
              const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
              el.scrollIntoView({ block: "start", behavior: reduced ? "auto" : "smooth" });
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onBlur={() => setQuery(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && query === null && ready) {
              // Opens the list with the current city's name.
              e.preventDefault();
              setQuery(originLabelById(value, lang)?.split(",")[0] ?? "");
              setActive(0);
            } else if (e.key === "Tab" && open && results.length === 1) {
              pick(results[0]!);
            } else if (e.key === "ArrowDown" && results.length) {
              e.preventDefault();
              setActive((i) => (i + 1) % results.length);
            } else if (e.key === "ArrowUp" && results.length) {
              e.preventDefault();
              setActive((i) => (i - 1 + results.length) % results.length);
            } else if (e.key === "Enter" && open) {
              // Never submits the form while choosing a city.
              e.preventDefault();
              const hit = results[active];
              if (hit) pick(hit);
            } else if (e.key === "Escape" && query !== null) {
              e.preventDefault();
              setQuery(null);
            }
          }}
        />
        {/* mousedown anywhere in the list (scrollbar, padding) must not blur the input and drop the typed text. */}
        <ul id={listId} role="listbox" aria-label={O.listAria} className={s.comboList} hidden={!open || results.length === 0} onMouseDown={(e) => e.preventDefault()}>
          {results.map((hit, i) => (
            <li
              key={hit.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={s.comboOption}
              // mousedown, not click: the input's blur would close the list before the click lands.
              onMouseDown={(e) => {
                e.preventDefault();
                pick(hit, true);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span>{hit.name}</span>
              <span className={s.muted}>{hit.region}</span>
            </li>
          ))}
        </ul>
        {open && results.length === 0 && (
          <div className={`${s.comboList} ${s.comboEmpty} ${s.muted}`} aria-hidden>
            {O.none}
          </div>
        )}
        <span className={s.srOnly} role="status" aria-live="polite">
          {open ? (results.length ? O.count(results.length) : O.none) : announce}
        </span>
      </div>
      {failed && (
        <button type="button" className={`${s.linkBtn} ${s.small} ${s.tapTarget}`} onClick={() => setAttempt((n) => n + 1)}>
          {O.retry}
        </button>
      )}
      <button type="button" className={`${s.linkBtn} ${s.small} ${s.tapTarget}`} onClick={locate} disabled={locating}>
        {locateIcon} {locating ? O.locating : O.locate}
      </button>
      {geoError && <span className={`${s.small} ${s.danger}`}>{geoError}</span>}
    </div>
  );
}
