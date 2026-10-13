// Algerian cities WORK is built around (relative coords in a 0–100 box, north
// at top). Not cartographically exact — a readable schematic of the network.
// `code` is the official wilaya number.
type City = { id: string; code: string; label: string; x: number; y: number; hub?: boolean };
const CITIES: City[] = [
  { id: 'alger', code: '16', label: 'Alger', x: 47, y: 17, hub: true },
  { id: 'oran', code: '31', label: 'Oran', x: 21, y: 21 },
  { id: 'constantine', code: '25', label: 'Constantine', x: 63, y: 16 },
  { id: 'annaba', code: '23', label: 'Annaba', x: 72, y: 12 },
  { id: 'tlemcen', code: '13', label: 'Tlemcen', x: 15, y: 26 },
  { id: 'setif', code: '19', label: 'Sétif', x: 57, y: 20 },
  { id: 'bechar', code: '08', label: 'Béchar', x: 23, y: 47 },
  { id: 'ouargla', code: '30', label: 'Ouargla', x: 58, y: 49 },
  { id: 'tamanrasset', code: '11', label: 'Tamanrasset', x: 54, y: 82 }
];

// Links radiate from Alger (the hub) + a few cross-links.
const LINKS: [string, string][] = [
  ['alger', 'oran'],
  ['alger', 'constantine'],
  ['alger', 'setif'],
  ['alger', 'bechar'],
  ['alger', 'ouargla'],
  ['constantine', 'annaba'],
  ['oran', 'tlemcen'],
  ['setif', 'constantine'],
  ['ouargla', 'tamanrasset'],
  ['bechar', 'tamanrasset']
];

// Stylised Algeria silhouette (wide Saharan body tapering north to the coast).
const ALGERIA_PATH =
  'M16 28 L14 23 L20 19 L31 17 L42 19 L52 16 L62 14 L71 11 L76 16 L79 26 ' +
  'L76 40 L70 52 L64 66 L56 84 L50 88 L44 82 L34 64 L26 50 L19 40 Z';

const byId = new Map(CITIES.map((c) => [c.id, c]));

interface Props {
  /** Wilaya code currently pointed at in the job list — highlighted on the map. */
  active?: string | null;
}

export function AlgeriaMap({ active = null }: Props) {
  return (
    <svg viewBox="0 0 90 95" className="h-full w-full overflow-visible" role="img" aria-label="Algerian cities on WORK">
      <path d={ALGERIA_PATH} fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="0.4" />

      {LINKS.map(([a, b]) => {
        const pa = byId.get(a)!;
        const pb = byId.get(b)!;
        return (
          <line
            key={`${a}-${b}`}
            x1={pa.x}
            y1={pa.y}
            x2={pb.x}
            y2={pb.y}
            stroke="var(--accent)"
            strokeWidth="0.3"
            strokeOpacity="0.45"
          />
        );
      })}

      {CITIES.map((c) => {
        const isActive = active === c.code;
        const anchorEnd = c.x > 65;
        const labelX = c.x + (anchorEnd ? -2.4 : 2.4);
        return (
          <g key={c.id}>
            <circle
              cx={c.x}
              cy={c.y}
              r={isActive ? 2 : c.hub ? 1.6 : 1.1}
              fill={isActive ? 'var(--stamp)' : 'var(--accent)'}
            />
            <text
              x={labelX}
              y={c.y - 0.4}
              textAnchor={anchorEnd ? 'end' : 'start'}
              className="font-mono"
              style={{ fontSize: '2.6px', fontWeight: 600, fill: isActive ? 'var(--stamp)' : 'var(--fg)' }}
            >
              {c.code}
            </text>
            <text
              x={labelX}
              y={c.y + 2.3}
              textAnchor={anchorEnd ? 'end' : 'start'}
              style={{ fontSize: '2px', fill: 'var(--muted)' }}
            >
              {c.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
