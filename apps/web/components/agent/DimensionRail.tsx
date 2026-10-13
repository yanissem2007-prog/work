'use client';
import { useTranslations } from 'next-intl';
import type { AgentReadiness } from '@work/types';
import { DIMENSIONS, weakestDimension } from './brief';

/** The four readiness dimensions as thin gauges; the weakest one is called out. */
export function DimensionRail({ readiness }: { readiness: AgentReadiness }) {
  const t = useTranslations('agent');
  const weakest = weakestDimension(readiness);

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
      {DIMENSIONS.map((d) => {
        const value = readiness.dimensions[d];
        const isWeakest = d === weakest;
        return (
          <div key={d}>
            <dt className="flex items-baseline justify-between gap-2 text-xs">
              <span className={isWeakest ? 'font-medium text-fg' : 'text-muted'}>{t(`dimensions.${d}`)}</span>
              <span className="font-mono tabular-nums text-muted">{value}</span>
            </dt>
            <dd className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--border)]">
              <span
                className="block h-full rounded-full"
                style={{ width: `${value}%`, background: isWeakest ? 'var(--warning)' : 'var(--accent)' }}
              />
            </dd>
            {isWeakest && <p className="mt-1.5 text-2xs text-warning">{t('weakest')}</p>}
          </div>
        );
      })}
    </dl>
  );
}
