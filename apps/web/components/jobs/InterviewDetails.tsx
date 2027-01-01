'use client';
import { useTranslations } from 'next-intl';
import { CalendarClock } from 'lucide-react';
import type { Interview } from '@work/types';
import { formatFull } from '@/lib/utils';

/** Where and when, shown to both the candidate and the recruiter. */
export function InterviewDetails({ interview }: { interview: Interview }) {
  const t = useTranslations('jobs.interview');
  const { at, mode, place, note } = interview;
  return (
    <div className="flex gap-3 rounded-xl border border-accent/30 bg-accent/5 p-4 text-sm">
      <CalendarClock size={18} aria-hidden className="mt-0.5 shrink-0 text-accent" />
      <div className="min-w-0 space-y-1">
        <p className="font-medium">
          <time dateTime={at}>{formatFull(at)}</time>
        </p>
        <p className="break-words">
          {t(`modes.${mode}`)}:{' '}
          {mode === 'online' ? (
            <a href={place} target="_blank" rel="noopener noreferrer" className="text-accent underline">
              {place}
            </a>
          ) : mode === 'phone' ? (
            <a href={`tel:${place.replace(/[^+\d]/g, '')}`} dir="ltr" className="text-accent underline">
              {place}
            </a>
          ) : (
            place
          )}
        </p>
        {note && <p className="whitespace-pre-wrap text-muted">{note}</p>}
      </div>
    </div>
  );
}
