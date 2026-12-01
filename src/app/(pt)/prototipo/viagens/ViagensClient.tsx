"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { DESTINATIONS } from "@/data/destinations";
import { deleteTrip, duplicateTrip, listTrips, renameTrip, sortTrips, type SavedTrip } from "@/prototype/saved-trips";
import { useI18n } from "@/i18n/context";
import { Mascot } from "../_ui/Mascot";
import s from "../prototipo.module.css";

const dateBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "Minhas viagens": the trips saved on this device, next ones first. Opening one runs the engine again. */
export function ViagensClient({ icons }: { icons: { open: ReactNode; device: ReactNode; plus: ReactNode } }) {
  const { t: ui, T, path } = useI18n();
  const V = ui.trips;
  const [trips, setTrips] = useState<SavedTrip[] | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  const refresh = () => setTrips(sortTrips(listTrips(), today));

  useEffect(() => {
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (trips === null) return <div className={s.skeleton} aria-busy="true" />;
  return (
    <div className={`${s.narrow} ${s.stack}`}>
      <div className={s.between}>
        <h1 className={s.h2}>{V.title}</h1>
        <Link href={path("/prototipo")} className={`${s.btnSoft} ${s.tapTarget}`}>
          {icons.plus} {V.new}
        </Link>
      </div>
      <p className={`${s.small} ${s.muted} ${s.inlineNote}`}>
        {icons.device} {V.deviceNote}
      </p>
      {trips.length === 0 ? (
        <div className={`${s.card} ${s.stack}`}>
          <Mascot size={44}>{V.empty}</Mascot>
          <Link href={path("/prototipo")} className={s.btn}>
            {V.start}
          </Link>
        </div>
      ) : (
        <ul className={s.tripList}>
          {trips.map((t) => {
            const place = t.destino === "auto" ? V.recommended : DESTINATIONS[t.destino].name;
            const when = t.inicio ? V.from(dateBr(t.inicio)) : t.mes ? T.months[t.mes - 1] : "";
            return (
              <li key={t.id} className={`${s.card} ${s.stackSm}`}>
                {renaming === t.id ? (
                  <form
                    className={s.row}
                    style={{ gap: 8 }}
                    onSubmit={(e) => {
                      e.preventDefault();
                      renameTrip(t.id, String(new FormData(e.currentTarget).get("name") ?? ""));
                      setRenaming(null);
                      refresh();
                    }}
                  >
                    <input name="name" className={s.input} defaultValue={t.name} maxLength={60} autoFocus aria-label={V.nameAria} />
                    <button type="submit" className={`${s.btnSoft} ${s.tapTarget}`}>
                      {ui.common.save}
                    </button>
                  </form>
                ) : (
                  <Link href={`${path("/prototipo/roteiro")}?${t.query}${t.query ? "&" : ""}salva=${t.id}`} className={s.tripCardLink}>
                    <span className={s.stackSm} style={{ gap: 2 }}>
                      <strong>{t.name}</strong>
                      <span className={s.tripWhen}>{when}</span>
                      <span className={`${s.small} ${s.muted}`}>
                        {place} · {ui.common.days(t.dias)} · {ui.common.people(t.people)}
                      </span>
                    </span>
                    {icons.open}
                  </Link>
                )}
                <div className={s.tripActions}>
                  <span className={`${s.tiny} ${s.muted}`}>{V.updated(dateBr(t.updatedAt))}</span>
                  <span className={s.tripButtons}>
                    <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setRenaming(t.id)}>
                      {V.rename}
                    </button>
                    <button
                      type="button"
                      className={`${s.linkBtn} ${s.small}`}
                      onClick={() => {
                        duplicateTrip(t.id);
                        refresh();
                      }}
                    >
                      {V.duplicate}
                    </button>
                    {confirming === t.id ? (
                      <button
                        type="button"
                        className={`${s.linkBtn} ${s.small} ${s.danger}`}
                        onClick={() => {
                          deleteTrip(t.id);
                          setConfirming(null);
                          refresh();
                        }}
                      >
                        {V.deleteSure}
                      </button>
                    ) : (
                      <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setConfirming(t.id)}>
                        {V.delete}
                      </button>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
