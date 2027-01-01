'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Calendar, Plus, Sparkles, Code2, Users2, Mic, Briefcase, GraduationCap } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { EventCard, type EventCardData } from '@/components/events/EventCard';
import type { EventType } from '@/lib/eventTypes';
import { cn } from '@/lib/utils';

type Scope = 'upcoming' | 'live' | 'past';

const TYPES: { id: EventType; icon: LucideIcon; tone: string }[] = [
  { id: 'hackathon', icon: Code2, tone: 'var(--blue)' },
  { id: 'workshop', icon: Sparkles, tone: 'var(--accent)' },
  { id: 'career-fair', icon: GraduationCap, tone: 'var(--success)' },
  { id: 'conference', icon: Briefcase, tone: 'var(--accent)' },
  { id: 'meetup', icon: Users2, tone: 'var(--success)' },
  { id: 'webinar', icon: Mic, tone: 'var(--warning)' }
];

const SCOPES: Scope[] = ['upcoming', 'live', 'past'];

export default function EventsPage() {
  const t = useTranslations('events');
  const [scope, setScope] = useState<Scope>('upcoming');
  const [types, setTypes] = useState<EventType[]>([]);

  const { data: events = [], isLoading } = useQuery<EventCardData[]>({
    queryKey: ['events', scope, types],
    queryFn: async () => (await api.get('/events', { params: { scope, type: types.join(',') || undefined } })).data.data
  });

  const mine = useQuery<EventCardData[]>({
    queryKey: ['events', 'mine'],
    queryFn: async () => (await api.get('/events/mine')).data.data
  });

  function toggleType(type: EventType) {
    setTypes((arr) => (arr.includes(type) ? arr.filter((x) => x !== type) : [...arr, type]));
  }

  return (
    <div className="space-y-8">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-3xl panel overflow-hidden p-8 sm:p-12"
      >
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <Calendar size={11} /> {t('list.eyebrow')}
        </div>
        <h1 className="mt-4 font-display text-4xl md:text-5xl tracking-tightest max-w-2xl">
          {t.rich('list.title', { accent: (chunks) => <span className="text-accent italic">{chunks}</span> })}
        </h1>
        <p className="mt-3 text-muted max-w-xl">{t('list.subtitle')}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/events/new">
            <Button variant="accent" size="lg">
              <Plus size={14} /> {t('hostCta')}
            </Button>
          </Link>
          <Button variant="panel" size="lg" asChild>
            <Link href="/universities">
              <GraduationCap size={14} /> {t('universities')}
            </Link>
          </Button>
        </div>
      </motion.section>

      {/* My events strip */}
      {mine.data && mine.data.length > 0 && (
        <section>
          <header className="flex items-baseline justify-between mb-3">
            <h2 className="font-display text-xl tracking-tighter">{t('list.yourEvents')}</h2>
            <span className="text-eyebrow">{t('list.upcomingCount', { count: mine.data.length })}</span>
          </header>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mine.data.slice(0, 3).map((e, i) => (
              <EventCard key={e._id} event={e} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Type chips */}
      <section>
        <p className="text-eyebrow mb-3">{t('list.browse')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {TYPES.map((type, i) => {
            const active = types.includes(type.id);
            return (
              <motion.button
                key={type.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => toggleType(type.id)}
                className={cn(
                  'rounded-2xl border p-4 text-start transition hover-border',
                  active ? 'border-accent bg-surface-2' : 'border-border bg-bg-elev/40 hover:border-border-strong'
                )}
              >
                <div className="size-9 rounded-xl grid place-items-center mb-2" style={{ background: 'var(--accent)' }}>
                  <type.icon size={14} />
                </div>
                <p className="text-sm font-medium">{t(`typePlural.${type.id}`)}</p>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Scope tabs */}
      <div className="flex gap-1.5">
        {SCOPES.map((s) => (
          <button
            key={s}
            onClick={() => setScope(s)}
            className={cn(
              'rounded-pill px-3 py-1 text-xs border transition',
              scope === s
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-border bg-surface hover:border-border-strong'
            )}
          >
            {t(`scope.${s}`)}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {!isLoading && events.length === 0 && (
        <Card variant="panel" className="text-center py-16">
          <Calendar size={26} className="mx-auto text-muted" />
          <p className="mt-3 font-medium">{t('list.emptyTitle')}</p>
          <p className="text-xs text-muted mt-1">{t('list.emptyBody')}</p>
        </Card>
      )}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {events.map((e, i) => (
          <EventCard key={e._id} event={e} index={i} />
        ))}
      </div>
    </div>
  );
}
