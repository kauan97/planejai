"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { DESTINATIONS } from "@/data/destinations";
import { deleteTrip, duplicateTrip, listTrips, renameTrip, sortTrips, type SavedTrip } from "@/prototype/saved-trips";
import s from "../prototipo.module.css";

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const dateBr = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "Minhas viagens": the trips saved on this device, next ones first. Opening one runs the engine again. */
export function ViagensClient({ empty, icons }: { empty: ReactNode; icons: { open: ReactNode; device: ReactNode; plus: ReactNode } }) {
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
        <h1 className={s.h2}>Minhas viagens</h1>
        <Link href="/prototipo" className={`${s.btnSoft} ${s.tapTarget}`}>
          {icons.plus} Nova viagem
        </Link>
      </div>
      <p className={`${s.small} ${s.muted} ${s.inlineNote}`}>
        {icons.device} Salvas só neste aparelho, sem cadastro. Em breve: entrar com o Google para abrir em outros aparelhos.
      </p>
      {trips.length === 0 ? (
        <div className={`${s.card} ${s.stack}`}>
          {empty}
          <Link href="/prototipo" className={s.btn}>
            Montar viagem
          </Link>
        </div>
      ) : (
        <ul className={s.tripList}>
          {trips.map((t) => {
            const place = t.destino === "auto" ? "Destino recomendado" : DESTINATIONS[t.destino].name;
            const when = t.inicio ? `a partir de ${dateBr(t.inicio)}` : t.mes ? MONTHS[t.mes - 1] : "";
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
                    <input name="name" className={s.input} defaultValue={t.name} maxLength={60} autoFocus aria-label="Nome da viagem" />
                    <button type="submit" className={`${s.btnSoft} ${s.tapTarget}`}>
                      Salvar
                    </button>
                  </form>
                ) : (
                  <Link href={`/prototipo/roteiro?${t.query}${t.query ? "&" : ""}salva=${t.id}`} className={s.tripCardLink}>
                    <span className={s.stackSm} style={{ gap: 2 }}>
                      <strong>{t.name}</strong>
                      <span className={s.tripWhen}>{when}</span>
                      <span className={`${s.small} ${s.muted}`}>
                        {place} · {t.dias} dia{t.dias > 1 ? "s" : ""} · {t.people} pessoa{t.people > 1 ? "s" : ""}
                      </span>
                    </span>
                    {icons.open}
                  </Link>
                )}
                <div className={s.tripActions}>
                  <span className={`${s.tiny} ${s.muted}`}>Atualizada em {dateBr(t.updatedAt)} · só neste aparelho</span>
                  <span className={s.tripButtons}>
                    <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setRenaming(t.id)}>
                      Renomear
                    </button>
                    <button
                      type="button"
                      className={`${s.linkBtn} ${s.small}`}
                      onClick={() => {
                        duplicateTrip(t.id);
                        refresh();
                      }}
                    >
                      Duplicar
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
                        Apagar mesmo
                      </button>
                    ) : (
                      <button type="button" className={`${s.linkBtn} ${s.small}`} onClick={() => setConfirming(t.id)}>
                        Apagar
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
