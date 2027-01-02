import type { CSSProperties, ReactNode } from "react";
import s from "./PackingTrack.module.css";

/** What goes into the suitcase at each question (keyed by the quiz field). */
export const PACKED: Record<string, { emoji: string; label: string }> = {
  lugares: { emoji: "🧴", label: "protetor solar" },
  ritmo: { emoji: "👟", label: "tênis confortável" },
  horario: { emoji: "⏰", label: "despertador" },
  comida: { emoji: "🍴", label: "apetite" },
  noite: { emoji: "👗", label: "roupa para a noite" },
  locomocao: { emoji: "🗺️", label: "mapa" },
  badalado: { emoji: "🕶️", label: "óculos de sol" },
  conhece: { emoji: "📷", label: "câmera" },
  ocasiao: { emoji: "🎁", label: "uma surpresa" },
  evitar: { emoji: "☂️", label: "guarda-chuva" },
  inclui: { emoji: "🎟️", label: "uma vontade" },
};
/** The same items on the Spanish screens. */
const PACKED_ES: Record<string, string> = {
  lugares: "protector solar", ritmo: "zapatillas cómodas", horario: "despertador", comida: "apetito", noite: "ropa para la noche",
  locomocao: "mapa", badalado: "anteojos de sol", conhece: "cámara", ocasiao: "una sorpresa", evitar: "paraguas", inclui: "unas ganas",
};

const STICKER_COLORS = ["var(--accent)", "var(--brand)", "#e76f51", "#8ab17d", "#6c8ebf"];

/**
 * Quiz progress as a little journey: the owl walks from the previous answer to the current one,
 * pulling a suitcase that gets a sticker per answer, and pops the item it just packed. The plane
 * waits at the end. Each quiz step is a fresh mount (the URL is the state), so the walk animates
 * from `--from` to `--to` with CSS only. Decorative: the step count is announced as text elsewhere.
 */
export function PackingTrack({ step, total, packed, owl, goal, lang = "pt" }: { step: number; total: number; packed: string; owl: ReactNode; goal: ReactNode; lang?: "pt" | "es" }) {
  const pct = (n: number) => `${Math.min(100, Math.max(0, (n / total) * 100))}%`;
  const item = PACKED[packed];
  const style = { "--from": pct(step - 1), "--to": pct(step) } as CSSProperties;
  return (
    <div className={s.track} style={style} aria-hidden>
      <div className={s.rail}>
        <span className={s.fill} />
      </div>
      <span className={s.goal} data-arrived={step >= total || undefined}>
        {goal}
      </span>
      <div className={s.traveler}>
        {item && (
          // Past the middle of the track the label grows to the left, so it never leaves the screen.
          <span className={`${s.pop} ${step / total > 0.5 ? s.popLeft : ""}`}>
            {item.emoji} + {lang === "es" ? (PACKED_ES[packed] ?? item.label) : item.label}
          </span>
        )}
        <svg className={s.suitcase} width="26" height="30" viewBox="0 0 26 30">
          <path className={s.handle} d="M9 6V3.5a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 1 17 3.5V6" />
          <rect className={s.case} x="2" y="6" width="22" height="19" rx="4" />
          <path className={s.strap} d="M8 6v19M18 6v19" />
          {Array.from({ length: Math.min(step, 8) }, (_, i) => (
            <circle key={i} cx={6 + (i % 4) * 4.7} cy={i < 4 ? 12 : 19} r="1.9" fill={STICKER_COLORS[i % STICKER_COLORS.length]} />
          ))}
          <circle className={s.wheel} cx="7" cy="27" r="2" />
          <circle className={s.wheel} cx="19" cy="27" r="2" />
        </svg>
        <span className={s.owl}>{owl}</span>
      </div>
    </div>
  );
}
