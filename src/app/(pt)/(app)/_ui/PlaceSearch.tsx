"use client";

import { useId, useState, type Ref } from "react";
import type { CatalogEntry } from "@/prototype/engine";
import { normalizeName } from "@/prototype/origins";
import { matchesParkWord } from "@/prototype/park-search";
import { useI18n } from "@/i18n/context";
import s from "../toolStyles";

const MAX_RESULTS = 8;

const SIGHTS = new Set(["beach", "trail", "attraction"]);
function searchRank(e: CatalogEntry, q: string, words: string[]): number {
  // "parque": the parks people travel for come before the town squares that have the word in their names.
  if (!e.source && words.every((w) => matchesParkWord(e, w))) return -1;
  const prefix = normalizeName(e.name).startsWith(q) ? 0 : 10;
  // Search-only last; Overture (often with a Foursquare twin) before Foursquare-only.
  const kind = e.source === "foursquare" ? 4 : e.source ? 3 : e.stroll ? 0 : SIGHTS.has(e.kind) ? 1 : 2;
  return prefix + kind;
}

/**
 * Search over a destination's places (already in memory): a combobox (ARIA listbox, arrows + Enter),
 * each result a full-width row with "+". Used by "＋ Adicionar" (roteiro) and "Não quero perder" (formulário).
 */
export function PlaceSearch({
  label,
  catalog,
  filter = () => true,
  marked = () => false,
  markedLabel,
  onPick,
  onEscape,
  onFocus,
  inputRef,
  autoFocus = false,
  placeholder,
  hideLabel = false,
  hint,
}: {
  label: string;
  catalog: CatalogEntry[];
  filter?: (entry: CatalogEntry) => boolean;
  /** Entries already chosen (shown with `markedLabel`, still selectable). */
  marked?: (entry: CatalogEntry) => boolean;
  markedLabel?: string;
  onPick: (entry: CatalogEntry) => void;
  onEscape?: () => void;
  onFocus?: () => void;
  inputRef?: Ref<HTMLInputElement>;
  autoFocus?: boolean;
  placeholder?: string;
  /** The surrounding card already says it ("Tem algo que você não quer perder?"): label for screen readers only. */
  hideLabel?: boolean;
  /** Line under the empty field; defaults to the generic search hint, and "" leaves it out. */
  hint?: string;
}) {
  const { t, T } = useI18n();
  const A = t.add;
  const id = useId();
  const listId = `${id}-list`;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const words = normalizeName(query).split(" ").filter(Boolean);
  const results = words.length
    ? catalog
        .filter(filter)
        .filter((e) => {
          const name = normalizeName(e.name).split(" ");
          return words.every((w) => name.some((n) => n.startsWith(w)) || matchesParkWord(e, w));
        })
        // Since the Foursquare-confirmed restaurants joined the catalog (hundreds of "… Jurerê" names), the
        // sights must not drown: name starting with the query first, then walks and sights, then food,
        // then search-only places. Stable sort keeps the catalog order inside each group.
        .map((e) => ({ e, rank: searchRank(e, normalizeName(query), words) }))
        .sort((a, b) => a.rank - b.rank)
        .map((x) => x.e)
        .slice(0, MAX_RESULTS)
    : [];
  const listOpen = words.length > 0 && results.length > 0;
  const kindOf = (e: CatalogEntry) => (e.stroll ? A.stroll : T.kind[e.kind]);
  const meta = (e: CatalogEntry) => `${kindOf(e)}${e.locality ? ` · ${e.locality}` : ""}${e.source === "overture" ? A.overture : e.source === "foursquare" ? A.foursquare : ""}`;
  const pick = (e: CatalogEntry) => {
    setQuery("");
    setActive(0);
    onPick(e);
  };

  return (
    <div className={s.stackSm}>
      <label className={hideLabel ? s.srOnly : s.label} htmlFor={id}>
        {label}
      </label>
      <div className={s.addSearch}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          id={id}
          className={s.input}
          type="text"
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && results[active] ? `${listId}-${active}` : undefined}
          aria-describedby={`${id}-hint`}
          autoFocus={autoFocus}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={placeholder ?? A.placeholder}
          value={query}
          onFocus={onFocus}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && results.length) {
              e.preventDefault();
              setActive((i) => (i + 1) % results.length);
            } else if (e.key === "ArrowUp" && results.length) {
              e.preventDefault();
              setActive((i) => (i - 1 + results.length) % results.length);
            } else if (e.key === "Enter") {
              // Never submits the surrounding form while searching.
              e.preventDefault();
              const hit = results[active];
              if (hit) pick(hit);
            } else if (e.key === "Escape") {
              e.preventDefault();
              if (query) setQuery("");
              else onEscape?.();
            }
          }}
        />
      </div>
      <p id={`${id}-hint`} className={`${s.small} ${s.muted}`} hidden={words.length > 0} style={{ margin: 0 }}>
        {hint ?? A.hint}
      </p>
      <p className={s.srOnly} role="status" aria-live="polite">
        {words.length ? A.count(results.length) : ""}
      </p>
      {words.length > 0 && results.length === 0 && (
        <p className={`${s.small} ${s.muted}`} style={{ margin: 0 }}>
          {A.none}
        </p>
      )}
      <ul id={listId} role="listbox" aria-label={A.results} className={s.addResults} hidden={!listOpen}>
        {results.map((e, i) => (
          <li
            key={e.id}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            aria-label={A.pick(e.name)}
            className={s.addOption}
            onMouseDown={(ev) => ev.preventDefault()}
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(e)}
          >
            <span className={s.addOptionText}>
              <strong>{e.name}</strong>
              <span className={`${s.small} ${s.muted}`}>
                {meta(e)}
                {marked(e) && markedLabel ? markedLabel : ""}
              </span>
            </span>
            <span className={s.addOptionPlus} aria-hidden="true">
              +
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
