'use client';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Info } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

const PARTS = ['skills', 'experience', 'location', 'recency', 'interests'] as const;

export type Breakdown = Record<(typeof PARTS)[number], number>;

type PlainReason = 'experience' | 'remote' | 'recent' | 'interests' | 'notRemote';
export type MatchReason =
  | { code: 'skills'; matched: number; total: number }
  | { code: PlainReason }
  | { code: 'near' | 'far'; km: number }
  | { code: 'salaryBelow'; expected: number };

export interface MatchScore {
  match: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: MatchReason[];
  breakdown: Breakdown;
}

const isGood = (r: MatchReason) => {
  if (r.code === 'skills') return r.matched * 2 >= r.total;
  return !['notRemote', 'far', 'salaryBelow'].includes(r.code);
};

export function MatchBreakdown({ breakdown }: { breakdown: Breakdown }) {
  const t = useTranslations('matches');
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
      {PARTS.map((part) => (
        <div key={part}>
          <dt className="text-xs text-muted">{t(`breakdown.${part}`)}</dt>
          <dd className="mt-1 flex items-center gap-2 text-sm tabular-nums">
            <span aria-hidden className="h-1 flex-1 overflow-hidden rounded bg-surface-2">
              <span className="block h-full bg-accent" style={{ width: `${breakdown[part]}%` }} />
            </span>
            {Math.round(breakdown[part])}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function MatchReasons({ reasons }: { reasons: MatchReason[] }) {
  const t = useTranslations('matches.reasons');
  const locale = useLocale();
  return (
    <ul className="space-y-1.5 text-sm">
      {reasons.map((reason) => {
        const good = isGood(reason);
        const Icon = good ? Check : Info;
        const values =
          reason.code === 'salaryBelow'
            ? { expected: new Intl.NumberFormat(locale === 'ar' ? 'ar-DZ' : locale).format(reason.expected) }
            : { ...reason };
        return (
          <li key={reason.code} className="flex gap-2">
            <Icon
              size={15}
              aria-hidden
              className={good ? 'mt-0.5 shrink-0 text-success' : 'mt-0.5 shrink-0 text-warning'}
            />
            {t(reason.code, values)}
          </li>
        );
      })}
    </ul>
  );
}

/** On a job page: where the score comes from and what would raise it. */
export function MatchPanel({ score }: { score: MatchScore }) {
  const t = useTranslations('matches');
  return (
    <section className="panel space-y-5 rounded-2xl p-6" aria-labelledby="match-heading">
      <h2 id="match-heading" className="font-display text-xl tracking-tighter">
        {t('why', { score: score.match })}
      </h2>
      <MatchBreakdown breakdown={score.breakdown} />
      <MatchReasons reasons={score.reasons} />
      {score.missingSkills.length > 0 && (
        <div>
          <h3 className="text-sm font-medium">{t('toLearn')}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {score.missingSkills.map((skill) => (
              <Badge key={skill} variant="outline">
                {skill}
              </Badge>
            ))}
          </div>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-accent">
            <Link
              href={`/roadmap?goal=${encodeURIComponent(score.missingSkills.slice(0, 3).join(', '))}`}
              className="hover:underline"
            >
              {t('planLearning')}
            </Link>
            <Link href="/settings?tab=profile" className="hover:underline">
              {t('haveThem')}
            </Link>
          </p>
        </div>
      )}
      <p className="text-xs text-muted">{t('estimate')}</p>
    </section>
  );
}
