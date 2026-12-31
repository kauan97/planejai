import { PRESETS, periodLabel, type Period } from "@/admin/period";
import { DESTINATION_IDS } from "@/data/destinations";
import { Icon } from "./icons";
import { destName } from "./labels";

export type FilterParams = Record<string, string | undefined>;

/** The href of the screen with `change` applied over the current params (page reset). */
export function filterHref(base: string, params: FilterParams, change: FilterParams, hash = ""): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) if (v && k !== "p") q.set(k, v);
  const s = q.toString();
  return `${base}${s ? `?${s}` : ""}${hash}`;
}

/**
 * The filters on top of Métricas and Roteiros criados, in one row: period presets as links, then a GET form with a
 * specific date range (the active filters and "limpar" show only when something beyond a preset is on) and the destination (and, on Roteiros, the channel). No JS needed; the URL is shareable.
 */
export function PeriodFilter({
  base,
  period,
  params,
  destino,
  vias,
  via,
  hidden = {},
  datesOnly = false,
}: {
  base: string;
  period: Period;
  params: FilterParams;
  destino?: string;
  vias?: string[];
  via?: string;
  hidden?: FilterParams;
  /** The screen has its own destination and channel menus (Roteiros). */
  datesOnly?: boolean;
}) {
  return (
    <div className="adm-pfilter">
      <nav className="adm-filter" aria-label="Período">
        {PRESETS.map((p) => (
          <a key={p.key} href={filterHref(base, { ...params, de: undefined, ate: undefined }, { periodo: p.key })} aria-current={period.preset === p.key ? "page" : undefined}>
            {p.label}
          </a>
        ))}
      </nav>
      <details className="adm-pdetails" open={!period.preset || (!datesOnly && (!!destino || !!via))}>
        <summary>
          <Icon name="calendar" size={16} /> {datesOnly ? "Escolher datas" : `Data, destino${vias ? " e canal" : ""}`}
          {!datesOnly && (destino || via || !period.preset) && <span className="adm-h2-count">{(destino ? 1 : 0) + (via ? 1 : 0) + (period.preset ? 0 : 1)}</span>}
        </summary>
        <form method="get" action={base} className="adm-pform">
          {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
          <label>
            <span>De</span>
            <input type="date" name="de" defaultValue={period.from} min={period.minDay} max={period.today} />
          </label>
          <label>
            <span>Até</span>
            <input type="date" name="ate" defaultValue={period.to} min={period.minDay} max={period.today} />
          </label>
          {!datesOnly && <label>
            <span>Destino</span>
            <select name="destino" defaultValue={destino ?? ""}>
              <option value="">Todos</option>
              {DESTINATION_IDS.map((id) => (
                <option key={id} value={id}>
                  {destName(id)}
                </option>
              ))}
            </select>
          </label>}
          {vias && (
            <label>
              <span>Canal</span>
              <select name="via" defaultValue={via ?? ""}>
                <option value="">Todos</option>
                {[...new Set([...(via ? [via] : []), ...vias])].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="adm-approve adm-pform-go">
            <Icon name="calendar" size={16} /> Aplicar
          </button>
        </form>
      </details>
      {(destino || via || !period.preset) && (
        <p className="adm-pfilter-now">
          <Icon name="calendar" size={15} /> <strong>{periodLabel(period)}</strong>
          {destino && <> · {destName(destino)}</>}
          {via && <> · via {via}</>} · <a href={base}>limpar filtros</a>
        </p>
      )}
    </div>
  );
}
