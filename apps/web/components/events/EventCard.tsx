'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Users2, MapPin, Globe2, Calendar } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useCountdown } from '@/hooks/useCountdown';
import { uiLocale } from '@/lib/utils';

export interface EventCardData {
  _id: string;
  slug: string;
  title: string;
  type: string;
  banner?: string;
  accent?: string;
  online: boolean;
  location?: string;
  startsAt: string;
  endsAt: string;
  counts: { going: number; maybe: number; waitlist: number };
  capacity?: number;
  hostType: string;
  host?: { name?: string; slug?: string; icon?: string; accent?: string; universityName?: string };
  tags?: string[];
}

const TYPE_TONE: Record<string, string> = {
  workshop: 'var(--accent)',
  hackathon: 'var(--blue)',
  'career-fair': 'var(--success)',
  conference: 'var(--accent)',
  meetup: 'var(--success)',
  webinar: 'var(--warning)'
};

/** A university signs with its own name, not that of the person who keeps its account. */
export function hostName({ hostType, host }: Pick<EventCardData, 'hostType' | 'host'>): string | undefined {
  return (hostType === 'university' && host?.universityName) || host?.name;
}

export function EventCard({ event, index = 0 }: { event: EventCardData; index?: number }) {
  const t = useTranslations('events');
  const tone = TYPE_TONE[event.type] ?? 'var(--accent)';
  const typeKey = `type.${event.type}`;
  const typeLabel = t.has(typeKey) ? t(typeKey) : event.type;
  const c = useCountdown(event.startsAt, event.endsAt);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ delay: index * 0.04, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={`/events/${event.slug}`}
        className="group block rounded-3xl overflow-hidden border border-border bg-bg-elev/60 hover:border-border-strong transition"
      >
        <div className="relative aspect-[16/9] overflow-hidden">
          {event.banner ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={event.banner}
              alt={event.title}
              className="size-full object-cover transition duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="size-full" style={{ background: 'var(--accent)' }} />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

          {/* Type + live state */}
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <Badge variant="soft" className="capitalize backdrop-blur" dot dotColor={tone}>
              {typeLabel}
            </Badge>
            {c.status === 'live' && (
              <Badge variant="accent" dot>
                <span className="size-1.5 rounded-full bg-white animate-pulse" /> {t('card.live')}
              </Badge>
            )}
          </div>

          {/* Bottom info overlay */}
          <div className="absolute inset-x-0 bottom-0 p-4">
            <p className="text-white/80 text-2xs flex items-center gap-1.5">
              <Calendar size={11} />
              {new Date(event.startsAt).toLocaleString(uiLocale(), { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
            <p className="mt-1 font-display text-lg tracking-tight text-white leading-tight line-clamp-2">
              {event.title}
            </p>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {c.status === 'upcoming' && (
            <div className="flex items-center gap-1.5">
              {[
                { id: 'd', l: t('countdown.daysShort'), v: c.days },
                { id: 'h', l: t('countdown.hoursShort'), v: c.hours },
                { id: 'm', l: t('countdown.minutesShort'), v: c.minutes },
                { id: 's', l: t('countdown.secondsShort'), v: c.seconds }
              ].map((x) => (
                <span key={x.id} className="text-2xs px-1.5 py-0.5 rounded bg-surface-2 tabular-nums font-medium">
                  {String(x.v).padStart(2, '0')}
                  {x.l}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-2xs text-muted">
            <span className="flex items-center gap-1">
              {event.online ? (
                <>
                  <Globe2 size={11} /> {t('online')}
                </>
              ) : (
                <>
                  <MapPin size={11} /> {event.location ?? '—'}
                </>
              )}
            </span>
            <span className="flex items-center gap-1">
              <Users2 size={11} /> {event.counts.going.toLocaleString(uiLocale())}
              {event.capacity ? ` / ${event.capacity.toLocaleString(uiLocale())}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {event.host?.icon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={event.host.icon} alt="" className="size-6 rounded" />
            ) : (
              <div
                className="size-6 rounded grid place-items-center text-2xs font-medium"
                style={{ background: event.host?.accent ?? 'var(--surface-2)' }}
              >
                {(hostName(event) ?? '?').slice(0, 1)}
              </div>
            )}
            <span className="text-xs text-muted truncate">{hostName(event) ?? t('card.host')}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
