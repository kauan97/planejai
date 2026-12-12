"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "@/i18n/context";
import { nationalHolidays } from "@/prototype/dates";
import { textOf } from "@/prototype/text";
import { addDaysIso, isDisabled, isWeekend, monthGrid, shiftMonth, spanDays, tapDay, type Phase } from "./range";
import s from "../prototipo.module.css";

/**
 * Departure and return in one calendar (tech lead, 12/12/2026). The two fields open it; the first tap is the
 * departure, the second the return, and both fields are filled. "Volta" with a departure set changes only the
 * return. Phones: a sheet from the bottom with one month; wider screens: a dialog with two months. National
 * holidays carry a dot (name in the label), weekends a light tint. No library: rules in range.ts.
 */
export function DateRange({
  start,
  days,
  min,
  maxDays,
  onChange,
  onClear,
}: {
  start?: string;
  days: number;
  min: string;
  maxDays: number;
  onChange: (start: string, days: number) => void;
  onClear: () => void;
}) {
  const { t, lang, locale } = useI18n();
  const L = t.planner;
  const C = L.calendar;
  const end = start ? addDaysIso(start, days - 1) : undefined;

  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("start");
  const [draft, setDraft] = useState<{ start?: string; end?: string }>({});
  const [hover, setHover] = useState<string | null>(null);
  const [month, setMonth] = useState((start ?? min).slice(0, 7));
  const [focusDay, setFocusDay] = useState(start ?? min);
  const [wide, setWide] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);

  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...o }).format(new Date(`${iso}T12:00:00Z`)).replace(/\./g, "");
  const fieldText = (iso?: string) => (iso ? fmt(iso, { weekday: "short", day: "numeric", month: "short" }) : C.pick);

  const names = textOf(lang).dates.holidays as Record<string, string>;
  const holidays = useMemo(() => {
    const y = Number(min.slice(0, 4));
    return new Map([y, y + 1, y + 2].flatMap((year) => nationalHolidays(year)).map((h) => [h.date, names[h.name] ?? h.name]));
  }, [min, names]);

  const openAt = (which: Phase, el: HTMLButtonElement) => {
    const p: Phase = which === "end" && start ? "end" : "start";
    const at = (p === "end" ? end : start) ?? min;
    opener.current = el;
    setPhase(p);
    setDraft({ start, end });
    setHover(null);
    setMonth(at.slice(0, 7));
    setFocusDay(at < min ? min : at);
    setWide(window.matchMedia("(min-width: 700px)").matches);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setHover(null);
    opener.current?.focus();
  };

  const pick = (day: string) => {
    const r = tapDay(phase, draft.start, day);
    if (r.done) {
      // The finished range stays on screen for a moment (the summary on top confirms it), then the sheet closes.
      setDraft({ start: r.start, end: r.end });
      setPhase("start");
      onChange(r.start, spanDays(r.start, r.end!));
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(close, reduced ? 0 : 320);
      return;
    }
    setDraft({ start: r.start });
    setPhase("end");
    setFocusDay(r.start);
  };

  // Esc closes; the page under the sheet does not scroll; focus starts on the chosen (or first) day.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab" || !panel.current) return;
      // Keep Tab inside the dialog (aria-modal): the page behind is not reachable while it is open.
      const items = [...panel.current.querySelectorAll<HTMLElement>("button:not([disabled])")].filter((el) => el.tabIndex >= 0);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus({ preventScroll: false });
  }, [open, focusDay, month]);

  const months = wide ? [month, shiftMonth(month, 1)] : [month];
  const lastShown = months[months.length - 1]!;
  const moveFocus = (day: string) => {
    const target = day < min ? min : day;
    if (target.slice(0, 7) < month) setMonth(target.slice(0, 7));
    else if (target.slice(0, 7) > lastShown) setMonth(wide ? shiftMonth(target.slice(0, 7), -1) : target.slice(0, 7));
    setFocusDay(target);
  };
  const onDayKey = (e: KeyboardEvent<HTMLButtonElement>, day: string) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      moveFocus(addDaysIso(day, step));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      const wd = new Date(`${day}T12:00:00Z`).getUTCDay();
      moveFocus(addDaysIso(day, e.key === "Home" ? -wd : 6 - wd));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      moveFocus(addDaysIso(day, e.key === "PageUp" ? -28 : 28));
    }
  };

  // The range drawn: the chosen one or, choosing the return, from the departure to the day under the pointer.
  const lo = draft.start;
  const previewing = phase === "end" && lo && hover && hover >= lo && !isDisabled(hover, { min, phase, start: lo, maxDays });
  const hi = previewing ? hover! : draft.end;
  const status = phase === "end" && lo ? C.pickReturn : C.pickDeparture;
  const summary = lo && hi ? C.range(fmt(lo, { day: "numeric", month: "short" }), fmt(hi, { day: "numeric", month: "short" }), spanDays(lo, hi)) : null;
  /** "Fevereiro 2027": the month capitalized by hand (CSS capitalize also turned "de" into "De"). */
  const monthTitle = (key: string) => {
    const name = fmt(`${key}-15`, { month: "long" });
    return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)} ${key.slice(0, 4)}`;
  };
  const weekdays = Array.from({ length: 7 }, (_, i) => fmt(addDaysIso("2027-02-07", i), { weekday: "short" }).slice(0, 3));

  return (
    <>
      <div className={s.whenDates}>
        {(["start", "end"] as const).map((which) => (
          <div key={which} className={s.whenDate}>
            <span className={`${s.small} ${s.muted}`} aria-hidden>
              {which === "start" ? L.departure : L.returnDate}
            </span>
            <button
              type="button"
              className={`${s.input} ${s.dateField}`}
              aria-haspopup="dialog"
              aria-label={`${which === "start" ? L.departure : L.returnDate}: ${fieldText(which === "start" ? start : end)}`}
              onClick={(e) => openAt(which, e.currentTarget)}
            >
              <span className={(which === "start" ? start : end) ? "" : s.muted}>{fieldText(which === "start" ? start : end)}</span>
            </button>
          </div>
        ))}
      </div>

      {open && (
        <div className={s.rangeBackdrop} onPointerDown={(e) => e.target === e.currentTarget && close()}>
          <div ref={panel} className={`${s.rangePanel} ${wide ? s.rangeWide : ""}`} role="dialog" aria-modal="true" aria-label={C.dialog}>
            <div className={s.rangeHead}>
              <button type="button" className={s.rangeNav} aria-label={C.prev} disabled={month <= min.slice(0, 7)} onClick={() => setMonth(shiftMonth(month, -1))}>
                ‹
              </button>
              <p className={s.rangeStatus} aria-live="polite">
                <strong>{status}</strong>
                {summary && <span className={`${s.small} ${s.muted}`}>{summary}</span>}
              </p>
              <button type="button" className={s.rangeNav} aria-label={C.next} onClick={() => setMonth(shiftMonth(month, 1))}>
                ›
              </button>
            </div>

            <div className={s.rangeMonths}>
              {months.map((key) => {
                const [y, m] = key.split("-").map(Number) as [number, number];
                return (
                  <table key={key} className={s.rangeGrid} role="grid" aria-label={monthTitle(key)}>
                    <caption className={s.rangeCaption}>{monthTitle(key)}</caption>
                    <thead>
                      <tr>
                        {weekdays.map((w, i) => (
                          <th key={i} scope="col" className={i % 6 === 0 ? s.rangeWeekendHead : undefined}>
                            {w}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {monthGrid(y, m).map((week, wi) => (
                        <tr key={wi}>
                          {week.map((day, di) => {
                            if (!day) return <td key={di} />;
                            const off = isDisabled(day, { min, phase, start: draft.start, maxDays });
                            const edge = day === lo || day === hi;
                            const inside = Boolean(lo && hi && day > lo && day < hi);
                            const holiday = holidays.get(day);
                            const tag = day === lo ? C.departureTag : day === hi ? C.returnTag : null;
                            const label = [fmt(day, { weekday: "long", day: "numeric", month: "long" }), tag, holiday ? `${C.holiday}: ${holiday}` : null].filter(Boolean).join(", ");
                            return (
                              <td key={di} role="gridcell" aria-selected={edge || inside}>
                                <button
                                  type="button"
                                  data-day={day}
                                  tabIndex={day === focusDay ? 0 : -1}
                                  disabled={off}
                                  aria-label={label}
                                  className={[s.rangeDay, isWeekend(day) ? s.rangeWeekend : "", inside ? s.rangeIn : "", edge ? s.rangeEdge : ""].join(" ")}
                                  onClick={() => pick(day)}
                                  onPointerEnter={() => setHover(day)}
                                  onFocus={() => setHover(day)}
                                  onKeyDown={(e) => onDayKey(e, day)}
                                >
                                  {Number(day.slice(8))}
                                  {holiday && <span className={s.rangeDot} aria-hidden />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })}
            </div>

            <div className={s.rangeFoot}>
              <span className={s.rangeLegendCol}>
                {phase === "end" && lo && !draft.end && (
                  <span className={s.rangeLegend}>{C.maxDays(maxDays, fmt(addDaysIso(lo, maxDays - 1), { day: "numeric", month: "short" }))}</span>
                )}
                <span className={s.rangeLegend}>
                  <span className={s.rangeDot} aria-hidden />
                  {C.legendHoliday}
                </span>
              </span>
              <span className={s.rangeActions}>
                {start && (
                  <button
                    type="button"
                    className={`${s.linkBtn} ${s.tapTarget}`}
                    onClick={() => {
                      onClear();
                      close();
                    }}
                  >
                    {C.clear}
                  </button>
                )}
                <button type="button" className={`${s.btnSoft} ${s.tapTarget}`} onClick={close}>
                  {C.close}
                </button>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
