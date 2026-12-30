'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import type { AgentMission } from '@work/types';
import { cn } from '@/lib/utils';
import { missionHref, whyKey } from './brief';

/** Resolve a mission's copy and destination from i18n — the API only sends ids. */
function useMissionCopy(m: AgentMission) {
  const t = useTranslations('agent');
  const askKey = `missions.${m.id}.ask`;
  const ask = t.has(askKey) ? t(askKey, m.params) : undefined;
  return {
    t,
    title: t(`missions.${m.id}.title`, m.params),
    why: t(whyKey(m), m.params),
    href: missionHref(m, ask)
  };
}

function ImpactChip({ impact, label }: { impact: number; label: string }) {
  if (impact <= 0) return null;
  return (
    <span
      className="rounded-full px-2 py-0.5 font-mono text-2xs font-medium tabular-nums"
      style={{ background: 'color-mix(in oklch, var(--success) 14%, transparent)', color: 'var(--success)' }}
    >
      {label}
    </span>
  );
}

/** The single most valuable move, given room to breathe. */
export function NextMove({ mission }: { mission: AgentMission }) {
  const { t, title, why, href } = useMissionCopy(mission);
  return (
    <article className="relative overflow-hidden rounded-2xl border border-border bg-bg-elev p-6 sm:p-7">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 start-0 w-1"
        style={{ background: mission.urgent ? 'var(--warning)' : 'var(--accent)' }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted">{t('nextMove')}</span>
        {mission.urgent && (
          <span className="rounded-full bg-warning/15 px-2 py-0.5 text-2xs font-medium text-warning">
            {t('urgent')}
          </span>
        )}
        <ImpactChip impact={mission.impact} label={t('impact', { n: mission.impact })} />
      </div>
      <h2 className="mt-4 font-display text-[length:clamp(1.35rem,1.1rem+0.8vw,1.85rem)] font-medium leading-tight tracking-tight">
        {title}
      </h2>
      <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-muted">{why}</p>
      <Link
        href={href}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-fg px-5 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90"
      >
        {t('go')} <ArrowRight size={15} className="rtl:-scale-x-100" />
      </Link>
    </article>
  );
}

/** A queued mission as a compact, scannable row. */
export function MissionRow({ mission }: { mission: AgentMission }) {
  const { t, title, why, href } = useMissionCopy(mission);
  return (
    <Link
      href={href}
      className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-border py-4 transition-colors last:border-b-0 hover:bg-surface/60 sm:px-2"
    >
      <span aria-hidden className={cn('size-2 rounded-full', mission.urgent ? 'bg-warning' : 'bg-accent')} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted">{why}</span>
      </span>
      <span className="flex items-center gap-3">
        <ImpactChip impact={mission.impact} label={t('impact', { n: mission.impact })} />
        <ArrowUpRight
          size={16}
          className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg rtl:-scale-x-100"
        />
      </span>
    </Link>
  );
}
