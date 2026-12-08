"use client";

import { useContext, useId, useRef, useState, type ReactNode } from "react";
import type { CatalogEntry, Slot } from "@/prototype/engine";
import { PlaceSearch } from "../_ui/PlaceSearch";
import s from "../prototipo.module.css";
import { ReplaceContext } from "./replace";
import { useI18n } from "@/i18n/context";

type SlotChoice = { slot: Slot; label: string; occupant: string | null };

/**
 * "＋ Adicionar" under each day, in two steps so it reads as a search and not as a list of buttons:
 * 1. a combobox (ARIA listbox, arrows + Enter) over the destination's places, already in memory;
 * 2. once a place is picked, "Quando?" with one big button per slot of the day that accepts it,
 *    plus "Guardar para depois". The engine then recomputes times and distances.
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
  slots: SlotChoice[];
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
  const { t, T } = useI18n();
  const A = t.add;
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<CatalogEntry | null>(null);

  const close = () => {
    setOpen(false);
    setChosen(null);
  };
  const pick = (entry: CatalogEntry) => setChosen(entry);
  const backToSearch = () => {
    setChosen(null);
    requestAnimationFrame(() => inputRef.current?.focus());
  };
  const go = (ev: React.MouseEvent, href: string, notify: () => void) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    close();
    notify();
    replace(href);
  };
  const meta = (e: CatalogEntry) =>
    `${e.stroll ? A.stroll : T.kind[e.kind]}${e.locality ? ` · ${e.locality}` : ""}${e.source === "overture" ? A.overture : e.source === "foursquare" ? A.foursquare : ""}`;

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
        {icon} {A.open}
      </button>
    );

  if (chosen) {
    const choices = slots.filter((x) => fits(x.slot, chosen));
    return (
      <div className={`${s.addPlace} ${s.noPrint}`}>
        <div className={s.addChosen}>
          <span>
            <strong>{chosen.name}</strong>
            <span className={`${s.small} ${s.muted}`}>
              {meta(chosen)}
              {inTrip.has(chosen.id) ? A.inTrip : ""}
            </span>
          </span>
          <button
            type="button"
            className={`${s.linkBtn} ${s.small}`}
            onClick={backToSearch}
          >
            {A.change}
          </button>
        </div>
        <p className={s.label} id={`${id}-when`}>
          {A.when(chosen.name)}
        </p>
        <div className={s.addWhen} role="group" aria-labelledby={`${id}-when`}>
          {choices.map((x) => (
            <a
              key={x.slot}
              className={s.addWhenBtn}
              href={hrefFor(x.slot, chosen.id)}
              onClick={(ev) =>
                go(ev, hrefFor(x.slot, chosen.id), () => onAdd(chosen.name))
              }
            >
              <strong>{x.label}</strong>
              {x.occupant && (
                <span className={`${s.small} ${s.muted}`}>
                  {A.instead(x.occupant)}
                </span>
              )}
            </a>
          ))}
          <a
            className={`${s.addWhenBtn} ${s.addWhenGhost}`}
            href={ideaHrefFor(chosen.id)}
            onClick={(ev) =>
              go(ev, ideaHrefFor(chosen.id), () => onIdea(chosen.name))
            }
          >
            <strong>{A.later}</strong>
            <span className={`${s.small} ${s.muted}`}>{A.laterHint}</span>
          </a>
        </div>
        <button
          type="button"
          className={`${s.linkBtn} ${s.small}`}
          onClick={close}
        >
          {t.common.close}
        </button>
      </div>
    );
  }

  return (
    <div className={`${s.addPlace} ${s.noPrint}`}>
      <PlaceSearch
        label={A.to(dayLabel)}
        catalog={catalog}
        filter={(e) => slots.some((x) => fits(x.slot, e))}
        marked={(e) => inTrip.has(e.id)}
        markedLabel={A.inTrip}
        onPick={pick}
        onEscape={close}
        inputRef={inputRef}
        autoFocus
      />
      <button
        type="button"
        className={`${s.linkBtn} ${s.small}`}
        onClick={close}
      >
        {t.common.close}
      </button>
    </div>
  );
}
