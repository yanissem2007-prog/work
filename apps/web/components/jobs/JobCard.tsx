'use client';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Bookmark, MapPin, Globe2, Building2, Sparkles } from 'lucide-react';
import type { Job } from '@work/types';
import { useSaveJob } from '@/hooks/useSaveJob';
import { CompanyMark } from '@/components/jobs/CompanyMark';
import { Badge } from '@/components/ui/Badge';
import { cn, formatRelative } from '@/lib/utils';
import { REGIONS } from './JobFilters';

interface Props {
  job: Job;
  saved?: boolean;
  matchScore?: number;
}

export function JobCard({ job, saved: initSaved, matchScore }: Props) {
  const t = useTranslations('jobs');
  const formatSalary = useSalaryFormatter();
  const { saved, toggle } = useSaveJob(job._id, initSaved ?? job.saved);

  return (
    <article className="panel relative rounded-2xl p-5 transition-colors hover:border-accent/40">
      <div className="flex items-start gap-4">
        <div className="size-12 rounded-xl bg-bg-elev border border-border grid place-items-center overflow-hidden shrink-0">
          {job.company?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={job.company.logo} alt="" className="size-full object-cover" />
          ) : (
            <Building2 size={20} className="text-muted" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/jobs/${job._id}`}
                className="block text-lg font-medium leading-snug after:absolute after:inset-0 after:rounded-2xl hover:underline"
              >
                {job.title}
              </Link>
              <p className="text-sm text-muted flex items-center gap-1.5 truncate">
                {job.company?.name}
                <CompanyMark company={job.company} />
              </p>
            </div>
            <button
              onClick={toggle}
              aria-pressed={saved}
              className={cn(
                'relative z-10 shrink-0 size-9 rounded-full grid place-items-center transition',
                saved ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface hover:text-fg'
              )}
              aria-label={saved ? t('saved') : t('save')}
            >
              <Bookmark size={15} className={cn(saved && 'fill-current')} />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span className="flex items-center gap-1">
              {job.remote ? (
                <>
                  <Globe2 size={12} /> {t('remote')}
                </>
              ) : job.hybrid ? (
                <>
                  <MapPin size={12} /> {[job.location, t('hybrid')].filter(Boolean).join(', ')}
                </>
              ) : (
                <>
                  <MapPin size={12} /> {job.location ?? '—'}
                </>
              )}
            </span>
            {job.region && <span>{regionLabel(job.region, t)}</span>}
            <span>{formatRelative(job.createdAt)}</span>
          </div>

          {(job.salaryMin || job.salaryMax) && (
            <p className="mt-2 text-sm font-medium">{formatSalary(job.salaryMin, job.salaryMax, job.currency)}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {matchScore !== undefined && (
              <Badge variant="accent" dot>
                <Sparkles size={10} /> {t('match', { n: matchScore })}
              </Badge>
            )}
            <Badge variant="soft" className="capitalize">
              {t(`types.${job.type}`)}
            </Badge>
            <Badge variant="soft" className="capitalize">
              {t(`levels.${job.experienceLevel}`)}
            </Badge>
            {job.skills.slice(0, 3).map((s) => (
              <Badge key={s} variant="outline">
                {s}
              </Badge>
            ))}
            {job.skills.length > 3 && <Badge variant="outline">+{job.skills.length - 3}</Badge>}
          </div>
        </div>
      </div>
    </article>
  );
}

export function fmtSalary(
  min?: number,
  max?: number,
  ccy = 'DZD',
  upTo: (amount: string) => string = (amount) => `Up to ${amount}`
) {
  const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  if (min && max) return `${fmt(min)}–${fmt(max)} ${ccy}`;
  if (min) return `${fmt(min)}+ ${ccy}`;
  if (max) return upTo(`${fmt(max)} ${ccy}`);
  return '';
}

/** Locale-aware salary formatter for client components. */
export function useSalaryFormatter() {
  const t = useTranslations('jobs');
  return (min?: number, max?: number, ccy?: string) =>
    fmtSalary(min, max, ccy, (amount) => t('salaryUpTo', { amount }));
}

export function regionLabel(region: string, t: (key: string) => string) {
  return (REGIONS as readonly string[]).includes(region) ? t(`regions.${region}`) : region;
}
