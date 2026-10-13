'use client';
import { useTranslations } from 'next-intl';
import type { AgentHiring, AgentMarket, AgentPipeline } from '@work/types';
import { cn } from '@/lib/utils';

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-bg-elev p-5">
      <h3 className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Stat({ value, label, tone }: { value: number | string; label: string; tone?: 'warning' }) {
  return (
    <div>
      <p
        className={cn(
          'font-mono text-[length:1.6rem] font-semibold leading-none tabular-nums',
          tone === 'warning' && 'text-warning'
        )}
      >
        {value}
      </p>
      <p className="mt-1.5 text-2xs uppercase tracking-[0.14em] text-muted">{label}</p>
    </div>
  );
}

/** How the open market reads the user: best match + the one skill to learn. */
export function MarketPanel({ market }: { market: AgentMarket }) {
  const t = useTranslations('agent.market');

  if (market.topMatch === null) {
    return (
      <Panel title={t('title')}>
        <p className="text-sm text-muted">{t('empty')}</p>
      </Panel>
    );
  }

  return (
    <Panel title={t('title')}>
      <div className="flex items-end justify-between gap-4">
        <Stat value={`${market.topMatch}%`} label={t('topMatch')} />
        <p className="text-end text-xs text-muted">{t('strong', { n: market.strongMatches })}</p>
      </div>
      <p className="mt-4 border-t border-border pt-4 text-sm leading-relaxed">
        {market.gap ? t('gap', { skill: market.gap.skill, share: market.gap.share }) : t('noGap')}
      </p>
    </Panel>
  );
}

/** Applications as a four-stage track; idle ones are flagged. */
export function PipelinePanel({ pipeline }: { pipeline: AgentPipeline }) {
  const t = useTranslations('agent.pipeline');
  return (
    <Panel title={t('title')}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-5">
        <Stat value={pipeline.active} label={t('active')} />
        <Stat value={pipeline.interview} label={t('interview')} />
        <Stat value={pipeline.offer} label={t('offer')} />
        <Stat value={pipeline.stale} label={t('stale')} tone={pipeline.stale > 0 ? 'warning' : undefined} />
      </div>
    </Panel>
  );
}

/** The recruiter's equivalent of the readiness gauge. */
export function HiringPanel({ hiring }: { hiring: AgentHiring }) {
  const t = useTranslations('agent.hiring');
  return (
    <section className="grid grid-cols-2 gap-6 rounded-2xl border border-border bg-bg-elev p-6 sm:grid-cols-4">
      <Stat value={hiring.openJobs} label={t('openJobs')} />
      <Stat
        value={hiring.awaitingReview}
        label={t('awaitingReview')}
        tone={hiring.awaitingReview > 0 ? 'warning' : undefined}
      />
      <Stat value={hiring.newApplicants} label={t('newApplicants')} />
      <Stat value={hiring.interviewing} label={t('interviewing')} />
    </section>
  );
}
