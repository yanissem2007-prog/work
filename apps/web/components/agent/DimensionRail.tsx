'use client';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import type { AgentReadiness } from '@work/types';
import { DIMENSIONS, weakestDimension } from './brief';

const EASE = [0.16, 1, 0.3, 1] as const;

/** The five readiness dimensions as thin gauges; the weakest one is called out. */
export function DimensionRail({ readiness }: { readiness: AgentReadiness }) {
  const t = useTranslations('agent');
  const weakest = weakestDimension(readiness);

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-5">
      {DIMENSIONS.map((d, i) => {
        const value = readiness.dimensions[d];
        const isWeakest = d === weakest;
        return (
          <div key={d}>
            <dt className="flex items-baseline justify-between gap-2 text-xs">
              <span className={isWeakest ? 'font-medium text-fg' : 'text-muted'}>{t(`dimensions.${d}`)}</span>
              <span className="font-mono tabular-nums text-muted">{value}</span>
            </dt>
            <dd className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--border)]">
              {/* scaleX, not width: stays on the compositor. */}
              <motion.span
                className="block h-full w-full origin-left rounded-full rtl:origin-right"
                style={{ background: isWeakest ? 'var(--warning)' : 'var(--accent)' }}
                initial={{ scaleX: 0 }}
                animate={{ scaleX: value / 100 }}
                transition={{ duration: 0.9, delay: 0.15 + i * 0.05, ease: EASE }}
              />
            </dd>
            {isWeakest && <p className="mt-1.5 text-2xs text-warning">{t('weakest')}</p>}
          </div>
        );
      })}
    </dl>
  );
}
