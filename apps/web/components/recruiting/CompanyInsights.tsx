'use client';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import type { ApplicationStatus } from '@work/types';
import { Skeleton } from '@/components/ui/Skeleton';
import { api } from '@/lib/api';

interface Insights {
  openJobs: number;
  views: number;
  applications: number;
  followers: number;
  byStatus: Partial<Record<ApplicationStatus, number>>;
  jobs: {
    _id: string;
    title: string;
    status: 'open' | 'closed' | 'draft';
    viewsCount: number;
    applicantsCount: number;
  }[];
}

const TOTALS = ['openJobs', 'views', 'applications', 'followers'] as const;
const STAGES: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offer', 'rejected', 'withdrawn'];

/** Counted from the company's own jobs and applications. */
export function CompanyInsights({ slug }: { slug: string }) {
  const t = useTranslations('companies.manage');
  const tj = useTranslations('jobs');
  const locale = useLocale();
  const number = new Intl.NumberFormat(locale);
  const { data } = useQuery<Insights>({
    queryKey: ['company-insights', slug],
    queryFn: async () => (await api.get(`/companies/${slug}/insights`)).data.data
  });
  if (!data) return <Skeleton className="h-64 w-full" />;
  const most = Math.max(1, ...STAGES.map((s) => data.byStatus[s] ?? 0));

  return (
    <section aria-labelledby="insights-heading" className="space-y-5">
      <h2 id="insights-heading" className="text-xl font-semibold tracking-tighter">
        {t('insights')}
      </h2>
      <dl className="panel grid grid-cols-2 gap-6 rounded-2xl p-6 sm:grid-cols-4">
        {TOTALS.map((key) => (
          <div key={key} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{t(`totals.${key}`)}</dt>
            <dd className="text-3xl font-semibold tabular-nums tracking-tighter">{number.format(data[key])}</dd>
          </div>
        ))}
      </dl>
      {data.applications > 0 && (
        <div className="panel rounded-2xl p-6">
          <h3 className="font-medium">{t('stages')}</h3>
          <dl className="mt-4 space-y-2 text-sm">
            {STAGES.map((stage) => {
              const count = data.byStatus[stage] ?? 0;
              return (
                <div key={stage} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3">
                  <dt className="truncate">{tj(`applicationStatus.${stage}`)}</dt>
                  <dd aria-hidden className="h-2 overflow-hidden rounded bg-surface-2">
                    <div className="h-full rounded bg-accent" style={{ width: `${(count / most) * 100}%` }} />
                  </dd>
                  <dd className="text-end tabular-nums">{number.format(count)}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
      {data.jobs.length > 0 && (
        <div className="panel overflow-x-auto rounded-2xl">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-muted">
              <tr>
                <th className="px-5 py-3 text-start font-medium">{tj('jobFallback')}</th>
                <th className="px-5 py-3 text-end font-medium">{t('totals.views')}</th>
                <th className="px-5 py-3 text-end font-medium">{t('totals.applications')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.jobs.map((job) => (
                <tr key={job._id}>
                  <td className="px-5 py-3">
                    <Link href={`/jobs/${job._id}`} className="font-medium hover:underline">
                      {job.title}
                    </Link>
                    {job.status !== 'open' && <span className="text-muted"> ({tj(`jobStatus.${job.status}`)})</span>}
                  </td>
                  <td className="px-5 py-3 text-end tabular-nums">{number.format(job.viewsCount ?? 0)}</td>
                  <td className="px-5 py-3 text-end tabular-nums">{number.format(job.applicantsCount ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
