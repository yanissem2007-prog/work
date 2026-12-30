'use client';
import type { LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import {
  Search,
  Plus,
  Palette,
  Code2,
  Scissors,
  PenLine,
  Megaphone,
  Sparkles,
  LayoutDashboard,
  ShoppingBag
} from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { GigCard, type GigCardData } from '@/components/freelance/GigCard';
import type { GigCategory as Cat } from '@/components/freelance/labels';
import { cn } from '@/lib/utils';

const CATEGORIES: { id: Cat; icon: LucideIcon; tone: string }[] = [
  { id: 'design', icon: Palette, tone: 'var(--stamp)' },
  { id: 'development', icon: Code2, tone: 'var(--accent)' },
  { id: 'editing', icon: Scissors, tone: 'var(--accent)' },
  { id: 'writing', icon: PenLine, tone: 'var(--warning)' },
  { id: 'marketing', icon: Megaphone, tone: 'var(--success)' }
];

const SORTS = ['relevance', 'rating', 'price', 'delivery'] as const;

export default function FreelancePage() {
  const t = useTranslations('freelance');
  const [q, setQ] = useState('');
  const [category, setCategory] = useState<Cat | null>(null);
  const [sort, setSort] = useState<(typeof SORTS)[number]>('relevance');

  const params = useMemo(
    () => ({
      q: q || undefined,
      category: category ?? undefined,
      sort: sort === 'relevance' ? undefined : sort
    }),
    [q, category, sort]
  );

  const { data: gigs = [], isLoading } = useQuery<GigCardData[]>({
    queryKey: ['gigs', params],
    queryFn: async () => (await api.get('/freelance/gigs', { params })).data.data
  });

  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-3xl panel overflow-hidden p-8 sm:p-12"
      >
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <ShoppingBag size={11} /> {t('browse.eyebrow')}
        </div>
        <h1 className="mt-4 font-display text-4xl md:text-5xl tracking-tightest max-w-2xl">
          {t.rich('browse.title', {
            accent: (chunks) => <span className="text-accent italic">{chunks}</span>
          })}
        </h1>
        <p className="mt-3 text-muted max-w-xl">{t('browse.subtitle')}</p>

        <div className="mt-6 flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[260px] max-w-xl">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <Input
              variant="panel"
              size="lg"
              placeholder={t('browse.searchPlaceholder')}
              className="pl-10"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Link href="/freelance/new">
            <Button variant="accent" size="lg">
              <Plus size={14} /> {t('browse.becomeSeller')}
            </Button>
          </Link>
          <Link href="/freelance/dashboard">
            <Button variant="panel" size="lg">
              <LayoutDashboard size={14} /> {t('browse.dashboard')}
            </Button>
          </Link>
        </div>
      </motion.section>

      {/* Category chips */}
      <section>
        <p className="text-eyebrow mb-3">{t('browse.categories')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <button
            onClick={() => setCategory(null)}
            className={cn(
              'rounded-2xl border p-4 text-left transition hover-border',
              category === null
                ? 'border-accent bg-surface-2'
                : 'border-border bg-bg-elev/40 hover:border-border-strong'
            )}
          >
            <div className="size-9 rounded-xl bg-accent grid place-items-center mb-2">
              <Sparkles size={14} className="text-accent-fg" />
            </div>
            <p className="text-sm font-medium">{t('categories.all')}</p>
          </button>
          {CATEGORIES.map((c, i) => {
            const active = category === c.id;
            return (
              <motion.button
                key={c.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setCategory(active ? null : c.id)}
                className={cn(
                  'rounded-2xl border p-4 text-left transition hover-border',
                  active ? 'border-accent bg-surface-2' : 'border-border bg-bg-elev/40 hover:border-border-strong'
                )}
              >
                <div className="size-9 rounded-xl grid place-items-center mb-2" style={{ background: 'var(--accent)' }}>
                  <c.icon size={14} className="text-white" />
                </div>
                <p className="text-sm font-medium">{t(`categories.${c.id}`)}</p>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Sort */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-eyebrow mr-1">{t('browse.sort')}</span>
        {SORTS.map((s) => (
          <button
            key={s}
            onClick={() => setSort(s)}
            className={cn(
              'rounded-pill px-3 py-1 text-xs border transition',
              sort === s
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-border bg-surface hover:border-border-strong'
            )}
          >
            {t(`browse.sorts.${s}`)}
          </button>
        ))}
      </div>

      {/* Gigs grid */}
      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {!isLoading && gigs.length === 0 && (
        <Card variant="panel" className="text-center py-16">
          <ShoppingBag size={26} className="mx-auto text-muted" />
          <p className="mt-3 font-medium">{t('browse.emptyTitle')}</p>
          <p className="text-xs text-muted mt-1">{t('browse.emptyHint')}</p>
        </Card>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {gigs.map((g, i) => (
          <GigCard key={g._id} gig={g} index={i} />
        ))}
      </div>
    </div>
  );
}
