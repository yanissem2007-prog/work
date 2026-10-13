'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Sparkles, Rss, RotateCcw } from 'lucide-react';
import type { AgentBrief } from '@work/types';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import { PulseRing } from '@/components/agent/PulseRing';
import { DimensionRail } from '@/components/agent/DimensionRail';
import { MissionRow, NextMove } from '@/components/agent/MissionCard';
import { HiringPanel, MarketPanel, PipelinePanel } from '@/components/agent/SignalPanels';
import { weakestDimension } from '@/components/agent/brief';

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Mission Control. Home is no longer a feed to scroll — it is a brief from the
 * career agent: how ready you are, what is holding you back, and the next move
 * that would help most. Adapts to the persona (student, talent, recruiter).
 * The social feed still lives at /feed.
 */
export default function HomePage() {
  const t = useTranslations('agent');
  const firstName = useAuthStore((s) => s.user?.name?.split(' ')[0] ?? '');
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['agent-brief'],
    queryFn: async () => (await api.get('/agent/brief')).data.data as AgentBrief,
    // Always stale: every visit revalidates in the background while the cached
    // brief renders instantly. Cheaper than invalidating from every mutation
    // that can move a mission (apply, CV edit, interview, profile…).
    staleTime: 0,
    refetchOnMount: 'always'
  });

  if (isLoading) return <BriefSkeleton />;

  if (isError || !data) {
    return (
      <div className="grid place-items-center gap-3 py-24 text-center">
        <p className="text-sm text-muted">{t('error')}</p>
        <button
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm hover:bg-surface"
        >
          <RotateCcw size={14} /> {t('retry')}
        </button>
      </div>
    );
  }

  const [next, ...queue] = data.missions;
  const isRecruiter = data.persona === 'recruiter';
  const askText =
    isRecruiter && data.hiring
      ? t('askHiring', { open: data.hiring.openJobs, review: data.hiring.awaitingReview })
      : data.readiness
        ? t('askPrompt', {
            score: data.readiness.score,
            tier: t(`tiers.${data.readiness.tier}`),
            weakest: t(`dimensions.${weakestDimension(data.readiness)}`)
          })
        : '';

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* ── Brief header ── */}
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE }}
        className="flex flex-col-reverse gap-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <p className="flex items-center gap-2 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted">
            <span className="size-1.5 animate-pulse rounded-full bg-accent" aria-hidden />
            {t('eyebrow')}
          </p>
          <h1 className="mt-3 font-display text-[length:clamp(1.75rem,1.15rem+1.6vw,2.5rem)] font-medium leading-[1.1] tracking-tight">
            {firstName && <span className="text-muted">{t('greeting', { name: firstName })} </span>}
            {isRecruiter ? t('hiringHeadline') : data.readiness && t(`headline.${data.readiness.tier}`)}
          </h1>
        </div>
        {data.readiness && (
          <PulseRing
            score={data.readiness.score}
            label={t('readiness')}
            tierLabel={t(`tiers.${data.readiness.tier}`)}
          />
        )}
      </motion.header>

      {data.readiness && <DimensionRail readiness={data.readiness} />}
      {data.hiring && <HiringPanel hiring={data.hiring} />}

      {/* ── Missions + signals ── */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {next ? (
            <NextMove mission={next} />
          ) : (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted">
              {t('allClear')}
            </p>
          )}
          {queue.length > 0 && (
            <section>
              <h2 className="mb-1 font-mono text-[0.7rem] uppercase tracking-[0.18em] text-muted">{t('queue')}</h2>
              <div>
                {queue.map((m) => (
                  <MissionRow key={m.id} mission={m} />
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          {data.market && <MarketPanel market={data.market} />}
          {data.pipeline && <PipelinePanel pipeline={data.pipeline} />}
          {askText && (
            <Link
              href={`/ai?ask=${encodeURIComponent(askText)}`}
              className="flex items-center gap-3 rounded-2xl bg-grad-accent p-5 text-accent-fg shadow-glow transition-opacity hover:opacity-95"
            >
              <Sparkles size={18} />
              <span className="text-sm font-medium">{t('ask')}</span>
            </Link>
          )}
          <Link
            href="/feed"
            className="flex items-center gap-2 px-1 text-xs text-muted transition-colors hover:text-fg"
          >
            <Rss size={13} /> {t('network')} →
          </Link>
        </aside>
      </div>
    </div>
  );
}

function BriefSkeleton() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-8" aria-busy>
      <div className="flex items-center justify-between gap-6">
        <div className="space-y-3">
          <div className="h-3 w-32 rounded bg-surface" />
          <div className="h-9 w-72 rounded bg-surface" />
        </div>
        <div className="size-36 rounded-full bg-surface sm:size-40" />
      </div>
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-8 rounded bg-surface" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="h-56 rounded-2xl bg-surface" />
        <div className="h-56 rounded-2xl bg-surface" />
      </div>
    </div>
  );
}
