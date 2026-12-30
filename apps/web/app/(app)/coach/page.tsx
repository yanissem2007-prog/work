'use client';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useLocale, useTranslations } from 'next-intl';
import { Sparkles, ArrowRight, Briefcase, BookOpen, User as UserIcon, Cpu, Award, History } from 'lucide-react';
import { api } from '@/lib/api';
import { Textarea } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { cn, formatRelative } from '@/lib/utils';
import { apiErrorMessage } from '@/lib/errors';

type Focus = 'career' | 'learning' | 'profile' | 'tech' | 'interview';

interface SessionSummary {
  _id: string;
  focus: string;
  goal: string;
  updatedAt: string;
  plan?: { done?: boolean }[];
}

const FOCI: { id: Focus; icon: LucideIcon }[] = [
  { id: 'career', icon: Briefcase },
  { id: 'learning', icon: BookOpen },
  { id: 'profile', icon: UserIcon },
  { id: 'tech', icon: Cpu },
  { id: 'interview', icon: Award }
];

const isFocus = (v: unknown): v is Focus => FOCI.some((f) => f.id === v);

export default function CoachHubPage() {
  const t = useTranslations('coach');
  const locale = useLocale();
  const te = useTranslations('errors');
  const router = useRouter();
  const [focus, setFocus] = useState<Focus>('career');
  const [goal, setGoal] = useState('');
  const [horizon, setHorizon] = useState(12);
  const [busy, setBusy] = useState(false);

  const past = useQuery<SessionSummary[]>({
    queryKey: ['coach-sessions'],
    queryFn: async () => (await api.get('/coach/sessions')).data.data
  });

  async function start() {
    if (goal.trim().length < 6) {
      toast.error(t('goalTooShort'));
      return;
    }
    setBusy(true);
    try {
      const r = await api.post('/coach/sessions', { focus, goal, horizonWeeks: horizon, language: locale });
      router.push(`/coach/${r.data.data._id}`);
    } catch (e) {
      toast.error(apiErrorMessage(e, te('generic')));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-3xl panel overflow-hidden p-8 sm:p-10"
      >
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <Sparkles size={11} /> {t('badge')}
        </div>
        <h1 className="mt-3 font-display text-4xl md:text-5xl tracking-tightest max-w-2xl">
          {t.rich('title', { accent: (chunks) => <span className="text-accent italic">{chunks}</span> })}
        </h1>
        <p className="mt-2 text-sm text-muted max-w-xl">{t('intro')}</p>
      </motion.section>

      {/* Focus picker */}
      <section>
        <p className="text-eyebrow mb-3">{t('pickFocus')}</p>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          {FOCI.map((f) => {
            const active = focus === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setFocus(f.id)}
                className={cn(
                  'rounded-lg border p-4 text-left transition-colors w-full h-full',
                  active ? 'border-accent bg-surface-2' : 'border-border bg-bg-elev hover:border-border-strong'
                )}
              >
                <div className="size-10 rounded-md grid place-items-center mb-3 bg-surface-2 text-accent">
                  <f.icon size={14} />
                </div>
                <p className="text-sm font-medium">{t(`foci.${f.id}.label`)}</p>
                <p className="text-2xs text-muted mt-0.5">{t(`foci.${f.id}.desc`)}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Goal input */}
      <section className="rounded-lg border border-border bg-bg-elev p-6 sm:p-8">
        <p className="text-eyebrow mb-3">{t('yourGoal')}</p>
        <Textarea
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder={t('goalPlaceholder')}
          className="min-h-24"
        />
        <div className="mt-3 flex items-center gap-3">
          <span className="text-xs text-muted">{t('horizon')}</span>
          <input
            type="range"
            min={2}
            max={26}
            value={horizon}
            onChange={(e) => setHorizon(Number(e.target.value))}
            className="accent-[var(--accent)] flex-1"
          />
          <span className="text-xs font-medium tabular-nums">{t('weeks', { count: horizon })}</span>
        </div>
        <Button onClick={start} loading={busy} className="mt-5">
          {busy ? t('building') : t('buildPlan')} <ArrowRight size={14} />
        </Button>
      </section>

      {/* Past sessions */}
      {past.data && past.data.length > 0 && (
        <section>
          <header className="flex items-baseline justify-between mb-3">
            <h2 className="font-display text-xl tracking-tighter flex items-center gap-2">
              <History size={14} /> {t('pastSessions')}
            </h2>
            <span className="text-eyebrow">{past.data.length}</span>
          </header>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {past.data.map((s) => {
              const done = (s.plan ?? []).filter((p) => p.done).length;
              const total = (s.plan ?? []).length || 1;
              return (
                <Link key={s._id} href={`/coach/${s._id}`}>
                  <Card variant="panel" interactive className="hover-border h-full">
                    <Badge variant="soft" className="capitalize">
                      {isFocus(s.focus) ? t(`focusNames.${s.focus}`) : s.focus}
                    </Badge>
                    <p className="mt-2 font-medium text-sm line-clamp-2">{s.goal}</p>
                    <p className="mt-1 text-2xs text-muted">{formatRelative(s.updatedAt)}</p>
                    <div className="mt-3 h-1 rounded bg-surface-2 overflow-hidden">
                      <div className="h-full bg-accent" style={{ width: `${(done / total) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-2xs text-muted tabular-nums">{t('stepsCount', { done, total })}</p>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
