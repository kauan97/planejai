/**
 * Roteiro SC mark: the "SC" monogram, where the C is a route that ends in an orange stop (the itinerary
 * arriving). Same drawing as src/app/icon.svg (favicon) and apple-icon.png. Server-rendered SVG,
 * decorative next to the wordmark (the link carries the label). Not the state's coat of arms or any
 * official mark: just the letters, in the app's teal and orange.
 */
export function LogoMark({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} aria-hidden focusable="false">
      <rect width="32" height="32" rx="8" fill="#0b6fa4" />
      <path
        d="M13.6 11.4c-.9-1.2-2.3-1.8-3.8-1.7-1.9.1-3.1 1.3-3 2.8.1 1.9 2.1 2.4 3.7 2.9 1.8.5 3.3 1.3 3.2 3.2-.1 1.7-1.7 2.9-3.7 2.9-1.6 0-3-.7-3.9-1.9"
        fill="none"
        stroke="#fff"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M25.4 11.2A6.2 6.2 0 1 0 25.4 20.8" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="25.6" cy="21" r="2.6" fill="#f2a33a" />
    </svg>
  );
}
