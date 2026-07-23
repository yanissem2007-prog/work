'use client';
import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';

// Algerian cities as a talent constellation (relative coords in a 0–100 box,
// north at top). Not cartographically exact — an evocative network of the
// real cities WORK is built around. `code` is the official wilaya number.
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

interface Props {
  /** Wilaya code currently hovered in the job list — lights that node up. */
  active?: string | null;
}

export function AlgeriaMap({ active = null }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const pos = (id: string) => CITIES.find((c) => c.id === id)!;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const lines = el.querySelectorAll<SVGLineElement>('[data-link]');
      // Draw connections when the map scrolls into view.
      const io = new IntersectionObserver(
        (entries) => {
          if (!entries[0].isIntersecting) return;
          io.disconnect();
          lines.forEach((line) => {
            const len = line.getTotalLength?.() ?? 100;
            gsap.set(line, { strokeDasharray: len, strokeDashoffset: len, opacity: 1 });
          });
          gsap.to(lines, {
            strokeDashoffset: 0,
            duration: 1.1,
            ease: 'power2.out',
            stagger: 0.08
          });
        },
        { threshold: 0.35 }
      );
      io.observe(el);
      return () => io.disconnect();
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <svg
      ref={ref}
      viewBox="0 0 90 95"
      className="h-full w-full overflow-visible"
      aria-label="Network of Algerian cities"
    >
      {/* silhouette */}
      <path
        d={ALGERIA_PATH}
        fill="color-mix(in oklch, var(--accent) 6%, transparent)"
        stroke="var(--accent)"
        strokeOpacity="0.3"
        strokeWidth="0.4"
      />

      {/* connections (animated draw) */}
      {LINKS.map(([a, b], i) => {
        const pa = pos(a),
          pb = pos(b);
        return (
          <line
            key={i}
            data-link
            x1={pa.x}
            y1={pa.y}
            x2={pb.x}
            y2={pb.y}
            stroke="var(--accent)"
            strokeWidth="0.3"
            strokeOpacity="0.4"
            opacity="0"
            strokeLinecap="round"
          />
        );
      })}

      {/* city nodes — the wilaya code is the label, the city name its caption */}
      {CITIES.map((c, i) => {
        const isActive = active === c.code;
        const anchorEnd = c.x > 65;
        return (
          <g key={c.id} data-active={isActive || undefined}>
            <motion.circle
              cx={c.x}
              cy={c.y}
              r={c.hub ? 1.7 : 1.2}
              fill={isActive ? 'var(--stamp)' : 'var(--accent)'}
              initial={{ scale: 0, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 + i * 0.06, type: 'spring', stiffness: 300, damping: 18 }}
            />
            {/* Halo only on the wilaya being pointed at — the single motion beat. */}
            {isActive && (
              <motion.circle
                cx={c.x}
                cy={c.y}
                fill="none"
                stroke="var(--stamp)"
                strokeWidth="0.35"
                initial={{ r: 1.7, opacity: 0.9 }}
                animate={{ r: 5.5, opacity: 0 }}
                transition={{ duration: 1.1, repeat: Infinity, ease: 'easeOut' }}
              />
            )}
            <text
              x={c.x + (anchorEnd ? -2.4 : 2.4)}
              y={c.y - 0.4}
              textAnchor={anchorEnd ? 'end' : 'start'}
              className="font-mono"
              style={{
                fontSize: '2.6px',
                letterSpacing: '0.04em',
                fill: isActive ? 'var(--stamp)' : 'var(--fg)',
                fontWeight: 600
              }}
            >
              {c.code}
            </text>
            <text
              x={c.x + (anchorEnd ? -2.4 : 2.4)}
              y={c.y + 2.3}
              textAnchor={anchorEnd ? 'end' : 'start'}
              style={{ fontSize: '2px', letterSpacing: '0.02em', fill: 'var(--muted)' }}
            >
              {c.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
