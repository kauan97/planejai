"use client";

import { useEffect, useState } from "react";
import type { DestinationId } from "@/data/destinations";
import type { CatalogEntry } from "@/prototype/engine";
import { loadDestinationClient, loadExtrasClient } from "@/prototype/load-client";
import { destinationData, isLoaded } from "@/prototype/registry";
import { useI18n } from "@/i18n/context";
import { PlaceSearch } from "../_ui/PlaceSearch";
import s from "../prototipo.module.css";

/** Every lodging we know there: OSM (curated) and Overture (search-only, with vacation rentals). */
function lodgingCatalog(destino: DestinationId): CatalogEntry[] {
  const data = destinationData(destino);
  const osm = data.places.lodging.map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags }));
  const extras = [...data.extras.values()].filter((p) => p.kind === "lodging").map((p): CatalogEntry => ({ id: p.id, name: p.name, kind: p.kind, region: p.region, geo: p.geo, tags: p.tags, source: "overture", locality: p.locality }));
  return [...osm, ...extras];
}

/**
 * "Já tenho hospedagem", as a search (04/12/2026) instead of a bare text field: picking the place sets it as
 * the base of the trip right away (`hosp`). Not on the list: the name can still be typed (MyBookings tries
 * to match it later).
 */
export function HotelSearch({ destino, picked, onPick, typed, onType }: { destino: DestinationId | "auto"; picked: string | null; onPick: (id: string, name: string) => void; typed: string; onType: (name: string) => void }) {
  const { t } = useI18n();
  const B = t.bookings;
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(() => (destino !== "auto" && isLoaded(destino) ? lodgingCatalog(destino) : null));
  const [free, setFree] = useState(Boolean(typed) && !picked);
  useEffect(() => {
    if (destino === "auto") return;
    let alive = true;
    loadDestinationClient(destino)
      .then(() => alive && setCatalog(lodgingCatalog(destino)))
      .then(() => loadExtrasClient(destino))
      .then(() => alive && setCatalog(lodgingCatalog(destino)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [destino]);

  if (destino === "auto" || free)
    return (
      <input className={s.input} value={typed} autoComplete="off" placeholder={B.hotelPlaceholder} aria-label={B.hotel} onChange={(e) => onType(e.target.value)} />
    );
  return (
    <div className={s.stackSm}>
      {picked && (
        <p className={`${s.small}`} role="status" style={{ margin: 0 }}>
          ✓ {B.hotelPicked(typed)}
        </p>
      )}
      <PlaceSearch label={B.hotel} hideLabel placeholder={B.hotelSearch} catalog={catalog ?? []} onPick={(e) => onPick(e.id, e.name)} />
      <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setFree(true)}>
        {B.hotelNotListed}
      </button>
    </div>
  );
}
