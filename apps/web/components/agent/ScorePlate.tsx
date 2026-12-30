import { Plate } from '@/components/brand/Plate';

interface Props {
  score: number;
  label: string;
  tierLabel: string;
}

/** Readiness out of 100, worn like a plate. */
export function ScorePlate({ score, label, tierLabel }: Props) {
  return (
    <div role="img" aria-label={`${label}: ${score}/100, ${tierLabel}`} className="shrink-0">
      <Plate size="xl">{score}</Plate>
      <p className="mt-2 text-sm text-muted">
        {label} · <span className="font-semibold text-fg">{tierLabel}</span>
      </p>
    </div>
  );
}
