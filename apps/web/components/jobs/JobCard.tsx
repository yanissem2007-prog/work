'use client';
import Link from 'next/link';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import { Bookmark, MapPin, Globe2, Building2, Sparkles, CheckCircle2 } from 'lucide-react';
import type { Job } from '@work/types';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';
import { Plate } from '@/components/brand/Plate';
import { cn, formatRelative } from '@/lib/utils';
import { distanceKm, wilayaFromLocation, wilayaName } from '@/lib/wilayas';
import { useHomeWilaya } from '@/hooks/useHomeWilaya';
import { REGIONS } from './JobFilters';

interface Props {
  job: Job;
  saved?: boolean;
  matchScore?: number;
}

export function JobCard({ job, saved: initSaved, matchScore }: Props) {
  const t = useTranslations('jobs');
  const locale = useLocale();
  const formatSalary = useSalaryFormatter();
  const wilaya = job.remote ? null : wilayaFromLocation(job.location);
  const home = useHomeWilaya();
  const km = home && wilaya ? distanceKm(home, wilaya) : null;
  const [saved, setSaved] = useState(!!initSaved);
  async function toggleSave(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setSaved((v) => !v);
    try {
      setSaved((await api.post(`/jobs/${job._id}/save`)).data.data.saved);
    } catch {
      setSaved((v) => !v);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="group relative panel rounded-lg p-5 hover:border-border-strong transition-colors"
    >
      <div className="flex items-start gap-4">
        <Plate title={wilaya ? wilayaName(wilaya, locale) : undefined} className="mt-0.5">
          {wilaya ?? (job.remote ? <Globe2 size={20} /> : <Building2 size={20} />)}
        </Plate>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link
                href={`/jobs/${job._id}`}
                className="block font-display text-2xl after:absolute after:inset-0 hover:underline sm:text-3xl"
              >
                {job.title}
              </Link>
              <p className="text-sm text-muted flex items-center gap-1.5 truncate">
                {job.company?.name}
                {job.company?.verified && <CheckCircle2 size={12} className="text-accent" />}
              </p>
            </div>
            <button
              onClick={toggleSave}
              className={cn(
                'relative z-10 shrink-0 size-10 rounded-full grid place-items-center transition',
                saved ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-surface hover:text-fg'
              )}
              aria-label={saved ? t('saved') : t('save')}
            >
              <Bookmark size={15} className={cn(saved && 'fill-current')} />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-1.5 text-sm text-muted">
            <span className="flex items-center gap-1">
              {job.remote ? (
                <>
                  <Globe2 size={12} /> {t('remote')}
                </>
              ) : (
                <>
                  <MapPin size={12} /> {job.location ?? '—'}
                </>
              )}
            </span>
            {job.region && <span>· {regionLabel(job.region, t)}</span>}
            {!!km && <span>· {t('distance', { km })}</span>}
            <span>· {formatRelative(job.createdAt)}</span>
          </div>

          {(job.salaryMin || job.salaryMax) && (
            <p className="mt-2 text-base font-semibold tabular-nums">
              {formatSalary(job.salaryMin, job.salaryMax, job.currency)}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-1.5">
            {matchScore !== undefined && (
              <Badge variant="accent" dot>
                <Sparkles size={10} /> {t('match', { n: matchScore })}
              </Badge>
            )}
            <Badge variant="soft">{t(`types.${job.type}`)}</Badge>
            <Badge variant="soft">{t(`levels.${job.experienceLevel}`)}</Badge>
            {job.skills.slice(0, 3).map((s) => (
              <Badge key={s} variant="outline">
                {s}
              </Badge>
            ))}
            {job.skills.length > 3 && <Badge variant="outline">+{job.skills.length - 3}</Badge>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function fmtSalary(
  min?: number,
  max?: number,
  currency = 'DZD',
  upTo: (amount: string) => string = (amount) => `Up to ${amount}`
) {
  const ccy = currency === 'DZD' ? 'DA' : currency;
  // Full amounts with thin spaces, the way salaries are written in Algeria.
  const fmt = (n: number) => n.toLocaleString('fr-FR');
  // Isolated left-to-right, or Arabic pages would show the range backwards.
  if (min && max) return `\u2066${fmt(min)} – ${fmt(max)}\u2069 ${ccy}`;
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
