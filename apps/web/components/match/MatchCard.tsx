'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Building2, MapPin, Globe2, Sparkles, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { MatchRing } from './MatchRing';
import { MatchBreakdown, MatchReasons, type MatchScore } from './MatchDetails';
import { useSalaryFormatter } from '@/components/jobs/JobCard';

interface Job {
  _id: string;
  title: string;
  type: string;
  experienceLevel: string;
  location?: string;
  remote?: boolean;
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  company?: { name?: string; slug?: string; logo?: string; verified?: boolean };
}

export interface MatchItem extends MatchScore {
  jobId: string;
  aiExplanation?: string;
  job: Job;
}

export function MatchCard({ item, index = 0 }: { item: MatchItem; index?: number }) {
  const t = useTranslations('matches');
  const tJobs = useTranslations('jobs');
  const formatSalary = useSalaryFormatter();
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, filter: 'blur(6px)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      viewport={{ once: true, margin: '-100px' }}
      transition={{ delay: index * 0.04, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl"
    >
      <div className="panel rounded-2xl p-5">
        <div className="flex items-start gap-4">
          <div className="size-12 rounded-xl bg-bg-elev border border-border grid place-items-center overflow-hidden shrink-0">
            {item.job.company?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.job.company.logo} alt="" className="size-full object-cover" />
            ) : (
              <Building2 size={20} className="text-muted" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <Link href={`/jobs/${item.jobId}`} className="font-medium leading-tight hover:underline block">
              {item.job.title}
            </Link>
            <p className="text-xs text-muted truncate">{item.job.company?.name}</p>
            <div className="mt-1.5 flex flex-wrap gap-2 text-xs text-muted">
              <span className="flex items-center gap-1">
                {item.job.remote ? (
                  <>
                    <Globe2 size={11} /> {tJobs('remote')}
                  </>
                ) : (
                  <>
                    <MapPin size={11} /> {item.job.location ?? '—'}
                  </>
                )}
              </span>
              <span className="capitalize">· {tJobs(`levels.${item.job.experienceLevel}`)}</span>
              {(item.job.salaryMin || item.job.salaryMax) && (
                <span>· {formatSalary(item.job.salaryMin, item.job.salaryMax, item.job.currency)}</span>
              )}
            </div>
          </div>

          <MatchRing value={item.match} size={84} />
        </div>

        {item.aiExplanation && (
          <p className="mt-3 text-sm text-fg-soft flex gap-2">
            <Sparkles size={12} className="text-accent shrink-0 mt-1" /> {item.aiExplanation}
          </p>
        )}

        <div className="mt-4 space-y-4">
          <MatchBreakdown breakdown={item.breakdown} />
          <MatchReasons reasons={item.reasons} />
        </div>

        {/* Skills overlap */}
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <div>
            <p className="text-2xs uppercase tracking-caps text-success mb-1.5">{t('matchedSkills')}</p>
            <div className="flex flex-wrap gap-1">
              {item.matchedSkills.length === 0 ? (
                <span className="text-2xs text-muted">{t('noOverlap')}</span>
              ) : (
                item.matchedSkills.slice(0, 8).map((s) => (
                  <Badge key={s} variant="soft">
                    {s}
                  </Badge>
                ))
              )}
            </div>
          </div>
          <div>
            <p className="text-2xs uppercase tracking-caps text-warning mb-1.5">{t('gap')}</p>
            <div className="flex flex-wrap gap-1">
              {item.missingSkills.length === 0 ? (
                <span className="text-2xs text-muted">{t('complete')}</span>
              ) : (
                item.missingSkills.slice(0, 6).map((s) => (
                  <Badge key={s} variant="outline">
                    + {s}
                  </Badge>
                ))
              )}
            </div>
          </div>
        </div>

        <Link
          href={`/jobs/${item.jobId}`}
          className="mt-4 inline-flex items-center gap-1 text-sm text-accent hover:underline"
        >
          {t('viewRole')} <ArrowRight size={13} />
        </Link>
      </div>
    </motion.div>
  );
}
