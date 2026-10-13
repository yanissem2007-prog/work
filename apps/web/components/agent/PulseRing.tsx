'use client';
import { motion } from 'framer-motion';
import { ringStroke } from './brief';

const RADIUS = 52;
const EASE = [0.16, 1, 0.3, 1] as const;

interface Props {
  score: number;
  label: string;
  tierLabel: string;
}

/** Readiness gauge: one ring, one number. Draws once on mount. */
export function PulseRing({ score, label, tierLabel }: Props) {
  const { dasharray, dashoffset } = ringStroke(score, RADIUS);

  return (
    <div
      role="img"
      aria-label={`${label}: ${score}/100 — ${tierLabel}`}
      className="relative grid size-36 shrink-0 place-items-center sm:size-40"
    >
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={RADIUS} fill="none" stroke="var(--border)" strokeWidth="5" />
        {/* Quarter ticks give the gauge an instrument feel without extra chrome. */}
        {[0, 25, 50, 75].map((pct) => {
          const angle = (pct / 100) * 2 * Math.PI;
          const x = 60 + Math.cos(angle) * (RADIUS + 7);
          const y = 60 + Math.sin(angle) * (RADIUS + 7);
          return <circle key={pct} cx={x} cy={y} r="1.1" fill="var(--muted)" />;
        })}
        <motion.circle
          cx="60"
          cy="60"
          r={RADIUS}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={dasharray}
          initial={{ strokeDashoffset: dasharray }}
          animate={{ strokeDashoffset: dashoffset }}
          transition={{ duration: 1.2, ease: EASE }}
        />
      </svg>
      <div className="text-center">
        <p className="font-mono text-[length:2.6rem] font-semibold leading-none tabular-nums tracking-tight sm:text-[length:3rem]">
          {score}
        </p>
        <p className="mt-0.5 text-2xs uppercase tracking-[0.16em] text-muted">{tierLabel}</p>
      </div>
    </div>
  );
}
