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
    <article className="rounded-xl bg-plate p-6 text-plate-ink sm:p-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{t('nextMove')}</span>
        {mission.urgent && (
          <span className="rounded-sm bg-plate-ink px-2 py-0.5 text-2xs font-semibold text-plate">{t('urgent')}</span>
        )}
        {mission.impact > 0 && <span className="text-sm">{t('impact', { n: mission.impact })}</span>}
      </div>
      <h2 className="mt-3 font-display text-[length:clamp(1.9rem,1.5rem+1.4vw,2.9rem)] leading-none">{title}</h2>
      <p className="mt-2 max-w-[52ch] text-base leading-relaxed">{why}</p>
      <Link
        href={href}
        className="mt-6 inline-flex items-center gap-2 rounded-md bg-plate-ink px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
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
      <span aria-hidden className={cn('size-2 rounded-full', mission.urgent ? 'bg-warning' : 'bg-border-strong')} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted">{why}</span>
      </span>
      <span className="flex items-center gap-3">
        <ImpactChip impact={mission.impact} label={t('impact', { n: mission.impact })} />
        <ArrowUpRight size={16} className="text-muted group-hover:text-fg rtl:-scale-x-100" />
      </span>
    </Link>
  );
}
