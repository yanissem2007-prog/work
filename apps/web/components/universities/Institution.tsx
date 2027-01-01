'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { Community, University } from '@work/types';
import { EventCard, type EventCardData } from '@/components/events/EventCard';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';

interface InstitutionData extends University {
  communities: Pick<Community, '_id' | 'slug' | 'name' | 'description' | 'icon' | 'accent' | 'membersCount'>[];
  events: EventCardData[];
  students: number;
}

/** What a university brings its students: events, communities, and how many of them are here. */
export function Institution({ handle }: { handle: string }) {
  const t = useTranslations('universities');
  const { data, isLoading, isError } = useQuery<InstitutionData>({
    queryKey: ['university', handle],
    queryFn: async () => (await api.get(`/universities/${handle}`)).data.data
  });

  if (isLoading) {
    return (
      <div className="grid place-items-center py-10">
        <Spinner />
      </div>
    );
  }
  if (isError || !data) return <p className="py-10 text-center text-muted">{t('loadFailed')}</p>;

  return (
    <div className="space-y-8">
      <p className="text-fg-soft">{t('students', { count: data.students })}</p>

      <section>
        <h2 className="mb-3 font-display text-xl tracking-tight">{t('events')}</h2>
        {data.events.length === 0 && <p className="text-sm text-muted">{t('noEvents')}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {data.events.map((event, i) => (
            <EventCard key={event._id} event={event} index={i} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-display text-xl tracking-tight">{t('communities')}</h2>
        {data.communities.length === 0 && <p className="text-sm text-muted">{t('noCommunities')}</p>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {data.communities.map((c) => (
            <li key={c._id}>
              <Card variant="panel" interactive className="relative h-full">
                <Link href={`/communities/${c.slug}`} className="font-medium after:absolute after:inset-0">
                  {c.name}
                </Link>
                {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>}
                <p className="mt-2 text-sm text-muted">{t('members', { count: c.membersCount ?? 0 })}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
