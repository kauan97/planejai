/**
 * Two-finger swipe gesture (tech lead's reference, 05/12/2026): a right hand with index and middle finger out,
 * leaning left, a cuff at the wrist, and the up/down arrows beside it. Own drawing, outline only (currentColor).
 */
export function SwipeHand({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 72 72" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {/* Arrows: up and down, side by side. */}
      <path d="M10 20v22M6 25l4-5 4 5" />
      <path d="M19 20v22M15 37l4 5 4-5" />
      {/* The hand, leaning left (the drawing is upright, rotated as a whole). */}
      <g transform="translate(6 2) rotate(-38 46 40)">
        {/* Index and middle finger, out. */}
        <rect x="36" y="8" width="7" height="26" rx="3.5" />
        <rect x="44" y="11" width="7" height="23" rx="3.5" />
        {/* Palm with the folded ring and little fingers, and the thumb on the left. */}
        <path d="M36 30c-3 0-5 2-5 5v3c0 2 1 3 2 4l3 3v6h18v-6c2-2 3-4 3-7v-6c0-2-1.5-3.5-3.5-3.5S53 30 52 31" />
        <path d="M36 37c-2.5-.5-4.5 1-4.5 3" />
        {/* Cuff at the wrist. */}
        <rect x="34" y="53" width="22" height="6" rx="3" />
      </g>
    </svg>
  );
}
