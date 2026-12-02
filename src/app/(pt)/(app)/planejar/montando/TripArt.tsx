import type { CSSProperties } from "react";
import a from "./TripArt.module.css";

/**
 * The "Montando sua viagem" scene (02/12/2026, asked by the tech lead; reviewed by the UX critic): the owl
 * flies along a dashed route and perches on a landmark of the destination — the Hercílio Luz bridge tower in
 * Florianópolis, the Pedra Furada in Urubici, a boat's mast in Bombinhas' bay, the tallest tower in Balneário
 * Camboriú. Any other destination gets a generic coast. Inline SVG + CSS only (no library); fixed aspect ratio
 * (no layout shift); with reduced motion the owl is already perched and nothing moves.
 */
const LANDING: Record<string, [number, number]> = {
  florianopolis: [193, 100],
  urubici: [141, 46],
  bombinhas: [196, 136],
  "balneario-camboriu": [76, 64],
};
const DEFAULT_LANDING: [number, number] = [200, 112];

export function TripArt({ destino }: { destino: string }) {
  const [lx, ly] = LANDING[destino] ?? DEFAULT_LANDING;
  // The owl's feet touch the landmark: the drawing's origin is the middle of the body (~16 px above the feet).
  const land = { "--lx": `${lx}px`, "--ly": `${ly - 16}px` } as CSSProperties;
  return (
    <div className={a.art} data-scene={destino} aria-hidden style={land}>
      <svg viewBox="0 0 360 200" className={a.svg} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ta-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={a.skyTop} />
            <stop offset="1" className={a.skyBottom} />
          </linearGradient>
          <linearGradient id="ta-sea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={a.seaTop} />
            <stop offset="1" className={a.seaBottom} />
          </linearGradient>
          <radialGradient id="ta-halo">
            <stop offset="0" stopColor="#fff6e5" stopOpacity="0.75" />
            <stop offset="1" stopColor="#fff6e5" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="200" fill="url(#ta-sky)" />
        <circle cx="306" cy="40" r="15" className={a.sun} />
        <g className={a.clouds}>
          <path d="M40 46c4-10 18-10 22-2 8-2 14 4 12 10H34c-4-4 0-10 6-8z" className={a.cloud} />
          <path d="M226 26c3-7 13-7 16-1 6-1 10 3 9 7h-29c-3-3 0-7 4-6z" className={a.cloud} />
        </g>
        {destino === "florianopolis" ? <Floripa /> : destino === "urubici" ? <Urubici /> : destino === "bombinhas" ? <Bombinhas /> : destino === "balneario-camboriu" ? <Camboriu /> : <Coast />}
        {/* A soft light where the owl lands: the eye follows it there. */}
        <circle cx={lx} cy={ly} r="26" fill="url(#ta-halo)" className={a.halo} />
        <path d={`M-10 160 C 50 80, ${lx - 90} ${ly - 50}, ${lx} ${ly - 18}`} className={a.route} />
        <Owl />
      </svg>
    </div>
  );
}

/** The burrowing owl (the mascot's look: white brows, long legs), flying in and perching. */
function Owl() {
  return (
    <g className={a.owl}>
      <g className={a.owlBody}>
        <path d="M-9 -2 C -22 -10, -26 2, -14 6 Z" className={`${a.wing} ${a.wingL}`} />
        <path d="M9 -2 C 22 -10, 26 2, 14 6 Z" className={`${a.wing} ${a.wingR}`} />
        <path d="M-3 12 V17 M3 12 V17" className={a.owlLegs} />
        <ellipse cx="0" cy="2" rx="10" ry="12" className={a.owlFeathers} />
        <ellipse cx="0" cy="6" rx="6" ry="7" className={a.owlBelly} />
        <path d="M-8 -6 Q -4 -9 -1 -6 M1 -6 Q 4 -9 8 -6" className={a.owlBrow} />
        <circle cx="-4" cy="-2.5" r="3.2" className={a.owlEyeWhite} />
        <circle cx="4" cy="-2.5" r="3.2" className={a.owlEyeWhite} />
        <circle cx="-4" cy="-2.5" r="1.6" className={a.owlEye} />
        <circle cx="4" cy="-2.5" r="1.6" className={a.owlEye} />
        <path d="M-1.6 0.5 L0 2.8 L1.6 0.5 Z" className={a.owlBeak} />
      </g>
    </g>
  );
}

function Floripa() {
  return (
    <g>
      <rect y="132" width="360" height="68" fill="url(#ta-sea)" />
      {/* The island: two hills, the darker one behind the houses */}
      <path d="M210 132 C 250 96, 300 92, 360 104 V 150 H 210 Z" className={a.hillBack} />
      <path d="M150 140 C 190 112, 240 110, 290 122 C 320 130, 348 128, 360 126 V 150 H 150 Z" className={a.hillFar} />
      <path d="M0 146 C 30 132, 70 132, 96 142 V 150 H 0 Z" className={a.hillNear} />
      {/* Hercílio Luz: two towers and the eyebar chain sagging between them, the deck below */}
      <g className={a.bridge}>
        <rect x="96" y="100" width="5" height="44" />
        <rect x="190" y="100" width="5" height="44" />
        <path d="M58 140 C 76 126, 90 108, 98 101 C 118 140, 170 140, 192 101 C 200 108, 216 126, 236 140" className={a.cable} />
        <rect x="54" y="139" width="186" height="4" rx="1" />
        {Array.from({ length: 9 }, (_, i) => {
          const x = 108 + i * 9.5;
          const t = (x - 98) / 94;
          const y = 101 + 4 * 33 * t * (1 - t);
          return <line key={i} x1={x} y1={y} x2={x} y2="139" className={a.hanger} />;
        })}
      </g>
      {/* Colorful houses on the island side */}
      {[
        [244, 122, "#f2a33a"],
        [258, 118, "#e85d4a"],
        [272, 121, "#5bb6e0"],
        [286, 117, "#f6d365"],
        [300, 121, "#7cc47f"],
      ].map(([x, y, c]) => (
        <g key={String(x)}>
          <rect x={Number(x)} y={Number(y)} width="12" height="14" fill={String(c)} />
          <path d={`M${Number(x) - 1} ${Number(y)} L${Number(x) + 6} ${Number(y) - 6} L${Number(x) + 13} ${Number(y)} Z`} className={a.roof} />
        </g>
      ))}
      <Waves />
    </g>
  );
}

function Urubici() {
  return (
    <g>
      <path d="M0 120 L50 80 L90 104 L141 56 L190 100 L240 72 L300 108 L360 84 V200 H0 Z" className={a.mountFar} />
      {/* Pedra Furada: a rock with a hole, on the highest ridge — the owl perches on top */}
      <path d="M125 76 C 127 46, 155 46, 157 76 Z" className={a.rock} />
      <ellipse cx="141" cy="64" rx="5" ry="6.5" className={a.hole} />
      <path d="M0 150 L60 114 L120 140 L180 110 L250 142 L310 118 L360 136 V200 H0 Z" className={a.mountMid} />
      <rect y="150" width="360" height="50" className={a.meadow} />
      {/* Fog drifting along the valley */}
      <ellipse cx="90" cy="128" rx="110" ry="7" className={a.fog} />
      <ellipse cx="270" cy="134" rx="120" ry="6" className={a.fog} />
      {/* Araucárias: a shorter trunk and a wide, dark "cup" crown in three tiers */}
      {[34, 76, 290, 330].map((x, i) => (
        <g key={x} transform={`translate(${x} ${164 - (i % 2) * 6}) scale(${i % 2 ? 1 : 1.2})`} className={a.araucaria}>
          <rect x="-1.5" y="-28" width="3" height="32" />
          <path d="M-26 -30 Q -13 -18 0 -26 Q 13 -18 26 -30 Q 14 -24 0 -22 Q -14 -24 -26 -30 Z" />
          <path d="M-20 -36 Q -10 -26 0 -32 Q 10 -26 20 -36 Q 10 -30 0 -29 Q -10 -30 -20 -36 Z" />
          <path d="M-12 -41 Q -6 -35 0 -38 Q 6 -35 12 -41 Q 6 -38 0 -36 Q -6 -38 -12 -41 Z" />
        </g>
      ))}
    </g>
  );
}

function Bombinhas() {
  return (
    <g>
      <rect y="120" width="360" height="80" fill="url(#ta-sea)" />
      <path d="M0 122 C 40 96, 90 96, 120 118 L126 136 H0 Z" className={a.hillNear} />
      <path d="M244 136 L250 124 C 280 92, 330 92, 360 110 V 136 Z" className={a.hillFar} />
      {/* The bay's beach between the two hills */}
      <path d="M120 128 C 160 146, 214 146, 250 128 L 250 136 C 214 152, 160 152, 120 136 Z" className={a.sandFill} />
      {/* A small lighthouse on the right point */}
      <g transform="translate(326 92)" className={a.lighthouse}>
        <path d="M-3 0 L3 0 L4 16 L-4 16 Z" />
        <rect x="-4" y="-4" width="8" height="4" className={a.lamp} />
      </g>
      {[
        [150, 160],
        [196, 154],
        [236, 166],
      ].map(([x, y]) => (
        // Position on the outer group, motion on the inner one (a CSS animation replaces the SVG transform).
        <g key={x} transform={`translate(${x} ${y})`}>
          <g className={a.boat}>
            <path d="M-10 0 H10 L6 5 H-6 Z" />
            <path d="M0 -18 V0 M0 -18 L9 -3 H0" className={a.sail} />
          </g>
        </g>
      ))}
      <g transform="translate(64 180)">
        <g className={a.fish}>
          <path d="M0 0 C 6 -5, 14 -5, 18 0 C 14 5, 6 5, 0 0 Z M18 0 L24 -4 V4 Z" />
        </g>
      </g>
      <Waves />
    </g>
  );
}

function Camboriu() {
  // Varied widths and heights, two tones; the tallest, thin tower first (where the owl lands).
  const towers: [number, number, number, boolean][] = [
    [70, 76, 12, true],
    [84, 52, 16, false],
    [102, 64, 12, true],
    [116, 44, 18, false],
    [136, 58, 11, true],
    [149, 48, 16, false],
    [167, 66, 12, true],
    [181, 40, 18, false],
  ];
  return (
    <g>
      <rect y="140" width="360" height="60" fill="url(#ta-sea)" />
      <path d="M230 140 C 262 98, 320 92, 360 104 V 142 H230 Z" className={a.hillFar} />
      <rect x="0" y="138" width="230" height="5" className={a.promenade} />
      {towers.map(([x, h, w, dark]) => (
        <g key={x}>
          <rect x={x} y={140 - h} width={w} height={h} className={dark ? a.towerDark : a.tower} />
          {Array.from({ length: Math.floor(h / 10) }, (_, k) => (
            <line key={k} x1={x + 2} x2={x + w - 2} y1={140 - h + 6 + k * 10} y2={140 - h + 6 + k * 10} className={a.window} />
          ))}
        </g>
      ))}
      {/* FG Big Wheel on the promenade, with its cabins */}
      <g transform="translate(36 108)">
        <path d="M-12 30 L0 0 L12 30" className={a.spoke} />
        <circle r="22" className={a.wheelRim} />
        <g className={a.wheelSpin}>
          {Array.from({ length: 8 }, (_, i) => {
            const ang = (i * Math.PI) / 4;
            return (
              <g key={i}>
                <line x1="0" y1="0" x2={22 * Math.cos(ang)} y2={22 * Math.sin(ang)} className={a.spoke} />
                <circle cx={22 * Math.cos(ang)} cy={22 * Math.sin(ang)} r="2.4" className={a.wheelCabin} />
              </g>
            );
          })}
        </g>
      </g>
      {/* Unipraias: from a pole by the towers up to the hill */}
      <line x1="208" y1="116" x2="208" y2="140" className={a.spoke} />
      <line x1="208" y1="116" x2="306" y2="98" className={a.cableCar} />
      <g className={a.cabin}>
        <rect x="-4" y="0" width="8" height="7" rx="1.5" />
        <line x1="0" y1="-4" x2="0" y2="0" />
      </g>
      <Waves />
    </g>
  );
}

/** Any destination without its own drawing yet: sea, a green point and a beach. */
function Coast() {
  return (
    <g>
      <rect y="126" width="360" height="74" fill="url(#ta-sea)" />
      <path d="M0 128 C 60 98, 140 96, 200 120 L 214 132 H0 Z" className={a.hillNear} />
      <path d="M150 128 C 200 140, 260 140, 320 128 L 320 134 C 260 146, 200 146, 150 134 Z" className={a.sandFill} />
      <Waves />
    </g>
  );
}

function Waves() {
  return (
    <g className={a.waves}>
      <path d="M0 176 q 15 -6 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0" />
      <path d="M-20 188 q 15 -6 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0 t 30 0" />
    </g>
  );
}
