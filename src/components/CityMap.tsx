// A drawn map of central Kraków, used when there's no Google Maps key: the Vistula, the Planty
// ring around the Old Town, Wawel, Błonia and the main streets. Simplified on purpose; places
// are put on it by their real coordinates.

const LNG0 = 19.905;
const LNG1 = 19.97;
const LAT0 = 50.074;
const LAT1 = 50.038;

/** Size of the drawing in pixels; the screen shows part of it and you pan around. */
export const MAP_W = 960;
export const MAP_H = Math.round((MAP_W * ((LAT0 - LAT1) * 111.2)) / ((LNG1 - LNG0) * 111.2 * Math.cos((50.056 * Math.PI) / 180)));

/** Where a coordinate falls on the drawing, in pixels. */
export function project(lat: number, lng: number) {
  return {
    x: Math.min(MAP_W - 24, Math.max(24, ((lng - LNG0) / (LNG1 - LNG0)) * MAP_W)),
    y: Math.min(MAP_H - 24, Math.max(24, ((LAT0 - lat) / (LAT0 - LAT1)) * MAP_H)),
  };
}

type P = [lat: number, lng: number];

/** A smooth path through the points (Catmull-Rom turned into curves). */
function smooth(points: P[], closed = false) {
  const pts = points.map(([la, ln]) => project(la, ln));
  if (closed) pts.push(pts[0], pts[1]);
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

const line = (points: P[]) => points.map(([la, ln], i) => `${i ? "L" : "M"}${project(la, ln).x.toFixed(1)} ${project(la, ln).y.toFixed(1)}`).join(" ");

const RIVER = smooth([
  [50.0572, 19.9],
  [50.0562, 19.912],
  [50.0552, 19.921],
  [50.0536, 19.9282],
  [50.0516, 19.9322],
  [50.0496, 19.9356],
  [50.0482, 19.9405],
  [50.0468, 19.9452],
  [50.0452, 19.9505],
  [50.0452, 19.9562],
  [50.0472, 19.9612],
  [50.0496, 19.9662],
  [50.0508, 19.9735],
]);

// the Planty: the park ring where the city walls stood
const PLANTY = smooth(
  [
    [50.0664, 19.9378],
    [50.0652, 19.9412],
    [50.0622, 19.9428],
    [50.0588, 19.9418],
    [50.0566, 19.9392],
    [50.0558, 19.9352],
    [50.0578, 19.9318],
    [50.0612, 19.9302],
    [50.0646, 19.9318],
  ],
  true,
);

const WAWEL = smooth(
  [
    [50.0556, 19.9338],
    [50.0552, 19.9372],
    [50.0538, 19.9378],
    [50.0528, 19.9352],
    [50.0538, 19.933],
  ],
  true,
);

const BLONIA = smooth(
  [
    [50.0648, 19.9055],
    [50.0628, 19.9182],
    [50.0592, 19.9168],
    [50.0572, 19.9105],
    [50.0598, 19.9052],
  ],
  true,
);

const PARK_JORDANA = smooth(
  [
    [50.0652, 19.9168],
    [50.0646, 19.9222],
    [50.0624, 19.922],
    [50.0628, 19.917],
  ],
  true,
);

const BEDNARSKI = smooth(
  [
    [50.0418, 19.9478],
    [50.0412, 19.9535],
    [50.0392, 19.954],
    [50.0396, 19.948],
  ],
  true,
);

// main streets: the ring roads, the roads to the bridges and a few long ones
const ROADS: P[][] = [
  [
    [50.074, 19.9248],
    [50.0656, 19.9248],
    [50.0592, 19.9246],
    [50.0552, 19.9262],
    [50.0533, 19.9286],
  ],
  [
    [50.0684, 19.9302],
    [50.0686, 19.9395],
    [50.0676, 19.9468],
    [50.0636, 19.9496],
    [50.0586, 19.9476],
    [50.0546, 19.9458],
  ],
  [
    [50.0548, 19.9378],
    [50.0546, 19.9458],
    [50.0552, 19.9545],
    [50.0565, 19.97],
  ],
  [
    [50.0548, 19.9405],
    [50.0478, 19.9433],
    [50.0412, 19.9452],
  ],
  [
    [50.0588, 19.9418],
    [50.0526, 19.9472],
    [50.0464, 19.9478],
    [50.0436, 19.9575],
    [50.0392, 19.9635],
  ],
  [
    [50.0622, 19.9428],
    [50.0618, 19.955],
    [50.0612, 19.97],
  ],
  [
    [50.0612, 19.9302],
    [50.061, 19.9248],
    [50.0612, 19.905],
  ],
  [
    [50.0646, 19.9318],
    [50.0698, 19.9205],
    [50.074, 19.9142],
  ],
  [
    [50.0533, 19.9286],
    [50.0494, 19.9265],
    [50.0436, 19.9235],
    [50.038, 19.9218],
  ],
  [
    [50.0496, 19.9356],
    [50.0462, 19.9338],
    [50.0408, 19.9322],
  ],
  [
    [50.0664, 19.9378],
    [50.074, 19.938],
  ],
  [
    [50.0652, 19.9412],
    [50.0708, 19.9465],
    [50.074, 19.952],
  ],
];

// the railway past the main station
const RAIL = line([
  [50.074, 19.9535],
  [50.0682, 19.9488],
  [50.0632, 19.9512],
  [50.0566, 19.9585],
  [50.0505, 19.9612],
  [50.0442, 19.9628],
  [50.038, 19.965],
]);

const LABELS: { text: string; at: P; size: number; muted?: boolean }[] = [
  { text: "Stare Miasto", at: [50.0594, 19.9366], size: 13 },
  { text: "Kazimierz", at: [50.0505, 19.9455], size: 13 },
  { text: "Podgórze", at: [50.0418, 19.9585], size: 13 },
  { text: "Zwierzyniec", at: [50.0548, 19.9125], size: 12 },
  { text: "Kleparz", at: [50.0702, 19.9395], size: 12 },
  { text: "Grzegórzki", at: [50.0598, 19.9615], size: 12 },
  { text: "Dębniki", at: [50.0468, 19.9262], size: 12 },
  { text: "Błonia", at: [50.0612, 19.9118], size: 11, muted: true },
  { text: "Wawel", at: [50.0526, 19.9395], size: 11, muted: true },
];

const RIVER_LABEL = project(50.0471, 19.9395);

export function CityMap() {
  return (
    <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden className="absolute inset-0 block text-ink">
      <defs>
        <pattern id="map-grain" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.7" className="fill-ink/[0.035]" />
        </pattern>
      </defs>
      <rect width={MAP_W} height={MAP_H} className="fill-[color-mix(in_oklab,var(--color-surface)_75%,var(--color-bg))]" />
      <rect width={MAP_W} height={MAP_H} fill="url(#map-grain)" />

      {/* parks */}
      <g className="fill-[#cfdcb4] dark:fill-[#25301d]">
        <path d={BLONIA} />
        <path d={PARK_JORDANA} />
        <path d={BEDNARSKI} />
        <path d={WAWEL} />
      </g>

      {/* streets: a soft edge, then the road */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {ROADS.map((r, i) => (
          <path key={`e${i}`} d={smooth(r)} strokeWidth={13} className="stroke-line" />
        ))}
        {ROADS.map((r, i) => (
          <path key={`r${i}`} d={smooth(r)} strokeWidth={9} className="stroke-card" />
        ))}
      </g>
      <path d={RAIL} fill="none" strokeWidth={3} strokeDasharray="10 7" className="stroke-ink/25" />

      {/* the Planty ring and the Old Town inside it */}
      <path d={PLANTY} className="fill-[color-mix(in_oklab,var(--color-surface-strong)_55%,transparent)]" />
      <path d={PLANTY} fill="none" strokeWidth={11} className="stroke-[#b9cd94] dark:stroke-[#2f3c24]" />
      {/* the Main Square, with the Cloth Hall across its middle and the town hall tower */}
      <g transform={`translate(${project(50.0617, 19.9373).x} ${project(50.0617, 19.9373).y}) rotate(-6)`}>
        <rect x={-22} y={-22} width={44} height={44} rx={2} className="fill-[color-mix(in_oklab,var(--color-surface-strong)_70%,var(--color-bg))] stroke-line" strokeWidth={1.5} />
        <rect x={-13} y={-4} width={26} height={8} rx={1.5} className="fill-ink/15" />
        <rect x={-15} y={8} width={5} height={5} rx={1} className="fill-ink/15" />
      </g>

      {/* the Vistula */}
      <path d={RIVER} fill="none" strokeWidth={34} strokeLinecap="round" className="stroke-[#a9c9d6] dark:stroke-[#1c3440]" />
      <path d={RIVER} fill="none" strokeWidth={24} strokeLinecap="round" className="stroke-[#bcd8e3] dark:stroke-[#22404d]" />
      <text x={RIVER_LABEL.x} y={RIVER_LABEL.y} transform={`rotate(-24 ${RIVER_LABEL.x} ${RIVER_LABEL.y})`} className="fill-[#5f8796] font-display italic" fontSize={14} fontWeight={600}>
        Wisła
      </text>

      {LABELS.map((l) => {
        const p = project(...l.at);
        return (
          <text
            key={l.text}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            fontSize={l.size}
            fontWeight={700}
            letterSpacing="0.06em"
            className={`${l.muted ? "fill-ink/35" : "fill-ink/45"} uppercase`}
            style={{ paintOrder: "stroke", stroke: "var(--color-bg)", strokeWidth: 3 }}
          >
            {l.text}
          </text>
        );
      })}
    </svg>
  );
}
