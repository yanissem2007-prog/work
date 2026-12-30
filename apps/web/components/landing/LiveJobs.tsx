'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import type { Job } from '@work/types';
import { useSalaryFormatter } from '@/components/jobs/JobCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { api } from '@/lib/api';
import { AlgeriaMap } from './AlgeriaMap';
import { FLIP, SECTION } from './styles';

/** Openings as they are in the database right now, next to where they are. */
export function LiveJobs() {
  const t = useTranslations('landing.jobs');
  const tj = useTranslations('jobs');
  const salary = useSalaryFormatter();
  const [active, setActive] = useState<string | null>(null);
  const jobs = useQuery<Job[]>({
    queryKey: ['landing', 'jobs'],
    queryFn: async () => (await api.get('/jobs?limit=5')).data.data
  });

  return (
    <section className="border-b border-border">
      <div className={`${SECTION} grid gap-12 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20`}>
        <div>
          <h2 className="max-w-[16ch] text-3xl font-semibold leading-tight tracking-tighter">{t('title')}</h2>
          <p className="mt-4 max-w-[46ch] leading-relaxed text-muted">{t('body')}</p>
          <div className="mx-auto mt-8 aspect-square w-full max-w-[380px]">
            <AlgeriaMap active={active} />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-4 border-b border-border-strong pb-3">
            <h3 className="font-medium">{t('latest')}</h3>
            <Link href="/jobs" className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline">
              {t('all')} <ArrowRight size={15} className={FLIP} />
            </Link>
          </div>
          {jobs.isLoading && (
            <div className="space-y-3 py-4">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          )}
          {(jobs.isError || jobs.data?.length === 0) && (
            <p className="py-10 text-muted">{jobs.isError ? t('error') : t('empty')}</p>
          )}
          <ul>
            {jobs.data?.map((job) => (
              <li key={job._id}>
                <Link
                  href={`/jobs/${job._id}`}
                  onMouseEnter={() => setActive(job.wilaya ?? null)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(job.wilaya ?? null)}
                  onBlur={() => setActive(null)}
                  className="group flex flex-col gap-1 border-b border-border py-4 sm:flex-row sm:items-center sm:gap-6"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-lg font-medium leading-snug group-hover:text-accent">{job.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {[
                        job.company?.name,
                        job.remote ? tj('remote') : job.location,
                        tj(`types.${job.type}`),
                        job.hybrid && tj('hybrid')
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <span className="text-sm font-medium tabular-nums">
                    {salary(job.salaryMin, job.salaryMax, job.currency)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
