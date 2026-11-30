"use client";

import { useContext, useId, useState, type ReactNode } from "react";
import type { CatalogEntry, Slot } from "@/prototype/engine";
import { normalizeName } from "@/prototype/origins";
import s from "../prototipo.module.css";
import { ReplaceContext } from "./replace";

const KIND: Record<CatalogEntry["kind"], string> = {
  beach: "Praia",
  trail: "Trilha",
  attraction: "Atração",
  restaurant: "Restaurante",
  bar: "Bar",
  lodging: "Hospedagem",
  car_rental: "Locadora",
  transit_hub: "Terminal",
};
const MAX_RESULTS = 8;

/**
 * "＋ Adicionar" under each day: search the destination's places (already in memory, no request)
 * and drop one into a slot of that day. The engine then recomputes times and distances, and warns
 * when the choice is one it would not have made (access, profile, long drive).
 */
export function AddPlace({
  dayLabel,
  catalog,
  inTrip,
  slots,
  fits,
  hrefFor,
  onAdd,
  ideaHrefFor,
  onIdea,
  onOpen,
  icon,
}: {
  dayLabel: string;
  catalog: CatalogEntry[];
  inTrip: Set<string>;
  slots: { slot: Slot; label: string; occupant: string | null }[];
  fits: (slot: Slot, entry: CatalogEntry) => boolean;
  hrefFor: (slot: Slot, placeId: string) => string;
  /** Called before the itinerary changes, to say what came in. */
  onAdd: (name: string) => void;
  /** "Guardar para depois": into the Ideas list, not into a day. */
  ideaHrefFor: (placeId: string) => string;
  onIdea: (name: string) => void;
  /** Opening the search fetches the search-only places (Overture). */
  onOpen: () => void;
  icon: ReactNode;
}) {
  const replace = useContext(ReplaceContext);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const words = normalizeName(query).split(" ").filter(Boolean);
  const results = words.length
    ? catalog
        .filter((e) => slots.some((x) => fits(x.slot, e)))
        .filter((e) => {
          const name = normalizeName(e.name).split(" ");
          return words.every((w) => name.some((n) => n.startsWith(w)));
        })
        .slice(0, MAX_RESULTS)
    : [];

  if (!open)
    return (
      <button
        type="button"
        className={`${s.linkBtn} ${s.tapTarget} ${s.noPrint}`}
        onClick={() => {
          setOpen(true);
          onOpen();
        }}
      >
        {icon} Adicionar um lugar
      </button>
    );
  return (
    <div className={`${s.addPlace} ${s.noPrint}`}>
      <label className={s.label} htmlFor={id}>
        Adicionar ao {dayLabel.toLowerCase()}
      </label>
      <input
        id={id}
        className={s.input}
        type="search"
        autoFocus
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Praia, trilha, restaurante…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      />
      <p className={s.srOnly} role="status" aria-live="polite">
        {words.length ? `${results.length} lugar${results.length === 1 ? "" : "es"}` : ""}
      </p>
      {words.length > 0 && results.length === 0 && <p className={`${s.small} ${s.muted}`}>Nenhum lugar com esse nome neste destino.</p>}
      <ul className={s.addList}>
        {results.map((e) => (
          <li key={e.id}>
            <span>
              <strong>{e.name}</strong>
              <span className={s.muted}>
                {" "}
                · {KIND[e.kind]}
                {e.locality ? ` · ${e.locality}` : ""}
                {inTrip.has(e.id) ? " · já está no roteiro" : ""}
                {e.source === "overture" ? " · fonte: Overture Maps" : ""}
              </span>
            </span>
            <span className={s.addSlots}>
              {slots
                .filter((x) => fits(x.slot, e))
                .map((x) => (
                  <a
                    key={x.slot}
                    className={s.chip}
                    href={hrefFor(x.slot, e.id)}
                    onClick={(ev) => {
                      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
                      ev.preventDefault();
                      setOpen(false);
                      setQuery("");
                      onAdd(e.name);
                      replace(hrefFor(x.slot, e.id));
                    }}
                  >
                    <span className={s.slotChip}>
                      {x.label}
                      {x.occupant && <small>no lugar de {x.occupant}</small>}
                    </span>
                  </a>
                ))}
              <a
                className={`${s.chip} ${s.chipGhost}`}
                href={ideaHrefFor(e.id)}
                onClick={(ev) => {
                  if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
                  ev.preventDefault();
                  setOpen(false);
                  setQuery("");
                  onIdea(e.name);
                  replace(ideaHrefFor(e.id));
                }}
              >
                Guardar para depois
              </a>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setOpen(false)}>
        Fechar
      </button>
    </div>
  );
}
