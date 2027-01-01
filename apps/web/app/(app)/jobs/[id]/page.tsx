'use client';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import {
  Building2,
  MapPin,
  Globe2,
  Briefcase,
  GraduationCap,
  Bookmark,
  ArrowLeft,
  ExternalLink,
  CalendarClock,
  CheckCircle2,
  Flag,
  PenLine,
  Users2
} from 'lucide-react';
import type { Application, Job } from '@work/types';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { CompanyMark } from '@/components/jobs/CompanyMark';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { JobCard, useSalaryFormatter } from '@/components/jobs/JobCard';
import { ReportDialog } from '@/components/moderation/ReportDialog';
import { useSaveJob } from '@/hooks/useSaveJob';
import { ApplyDrawer } from '@/components/jobs/ApplyDrawer';
import { MatchRing } from '@/components/match/MatchRing';
import { MatchPanel, type MatchScore } from '@/components/match/MatchDetails';
import { formatRelative } from '@/lib/utils';

export default function JobDetailPage() {
  const t = useTranslations('jobs');
  const formatSalary = useSalaryFormatter();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [applyOpen, setApplyOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const { data: job, isLoading } = useQuery<Job>({
    queryKey: ['job', id],
    queryFn: async () => (await api.get(`/jobs/${id}`)).data.data
  });

  const { data: matchScore } = useQuery<MatchScore | null>({
    queryKey: ['match', 'job', id],
    enabled: !!user,
    queryFn: async () => (await api.get(`/match/job/${id}`)).data.data
  });

  const { data: myApps } = useQuery<Application[]>({
    queryKey: ['my-applications'],
    enabled: !!user,
    queryFn: async () => (await api.get('/jobs/applications')).data.data
  });
  const application = myApps?.find((a) => a.jobId === id);

  const { data: similar = [] } = useQuery<Job[]>({
    queryKey: ['job', id, 'similar'],
    queryFn: async () => (await api.get(`/jobs/${id}/similar`)).data.data
  });
  const { saved, toggle } = useSaveJob(id, job?.saved);

  function apply() {
    if (user) setApplyOpen(true);
    else router.push(`/login?next=${encodeURIComponent(`/jobs/${id}`)}`);
  }

  if (isLoading)
    return (
      <div className="grid place-items-center py-20">
        <Spinner />
      </div>
    );
  if (!job) return <p className="text-muted">{t('notFound')}</p>;

  const isOwner = user?.id === job.recruiterId;
  const deadline = job.expiresAt ? new Date(job.expiresAt) : null;
  const isClosed = job.status !== 'open' || (!!deadline && deadline < new Date());

  return (
    <div className="space-y-6">
      <Link href="/jobs" className="text-sm text-muted hover:text-fg inline-flex items-center gap-1">
        <ArrowLeft size={14} className="rtl:-scale-x-100" /> {t('backToJobs')}
      </Link>

      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel rounded-2xl p-6 lg:p-8"
      >
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <div className="size-16 rounded-2xl bg-bg-elev border border-border grid place-items-center overflow-hidden shrink-0">
            {job.company?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={job.company.logo} alt="" className="size-full object-cover" />
            ) : (
              <Building2 size={26} className="text-muted" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Link href={`/companies/${job.company?.slug}`} className="text-sm hover:underline">
                {job.company?.name}
              </Link>
              <CompanyMark company={job.company} />
              <Badge variant="success" dot>
                {t('applicants', { count: job.applicantsCount ?? 0 })}
              </Badge>
            </div>
            <h1 className="font-display text-3xl tracking-tighter">{job.title}</h1>
            <div className="mt-3 flex flex-wrap gap-3 text-sm text-muted">
              <span className="flex items-center gap-1">
                {job.remote ? (
                  <>
                    <Globe2 size={14} /> {t('remote')}
                  </>
                ) : (
                  <>
                    <MapPin size={14} /> {[job.location, job.hybrid && t('hybrid')].filter(Boolean).join(', ') || '—'}
                  </>
                )}
              </span>
              <span className="flex items-center gap-1">
                <Briefcase size={14} /> {t(`types.${job.type}`)}
              </span>
              <span className="flex items-center gap-1">
                <GraduationCap size={14} /> {t(`levels.${job.experienceLevel}`)}
              </span>
              {deadline && (
                <span className="flex items-center gap-1">
                  <CalendarClock size={14} />{' '}
                  {t('deadline', { date: deadline.toLocaleDateString(locale, { day: 'numeric', month: 'long' }) })}
                </span>
              )}
              <span>{t('posted', { time: formatRelative(job.createdAt) })}</span>
            </div>
            {(job.salaryMin || job.salaryMax) && (
              <p className="mt-3 text-lg font-medium">{formatSalary(job.salaryMin, job.salaryMax, job.currency)}</p>
            )}
          </div>

          {matchScore && !isOwner && (
            <div className="hidden sm:flex flex-col items-center gap-1 shrink-0">
              <MatchRing value={matchScore.match} size={96} />
              <p className="text-sm text-muted">{t('yourMatch')}</p>
            </div>
          )}

          <div className="flex flex-col gap-2 w-full sm:w-auto sm:min-w-[180px]">
            {isOwner ? (
              <Button variant="panel" size="lg" className="w-full" asChild>
                <Link href="/jobs/manage">{t('manage')}</Link>
              </Button>
            ) : application ? (
              <Button variant="panel" size="lg" className="w-full" asChild>
                <Link href="/jobs/applications">
                  <CheckCircle2 size={16} /> {t(`applicationStatus.${application.status}`)}
                </Link>
              </Button>
            ) : isClosed ? (
              <Button variant="panel" size="lg" disabled className="w-full">
                {t('closed')}
              </Button>
            ) : (
              <Button variant="accent" size="lg" className="w-full" onClick={apply}>
                {t('apply')}
              </Button>
            )}
            <Button variant="panel" size="lg" className="w-full" onClick={toggle} aria-pressed={saved}>
              <Bookmark size={16} className={saved ? 'fill-current text-accent' : undefined} />{' '}
              {t(saved ? 'saved' : 'save')}
            </Button>
            {user && !isOwner && !application && !isClosed && (
              <Button variant="ghost" size="sm" asChild>
                <Link href={`/ai/cover-letter?job=${id}`}>
                  <PenLine size={14} /> {t('draftLetter')}
                </Link>
              </Button>
            )}
            {job.applyUrl && (
              <a href={job.applyUrl} target="_blank" rel="noopener">
                <Button variant="ghost" size="sm" className="w-full text-xs">
                  {t('externalLink')} <ExternalLink size={12} />
                </Button>
              </a>
            )}
          </div>
        </div>
      </motion.section>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_280px] gap-6">
        <section className="space-y-6">
          {matchScore && !isOwner && <MatchPanel score={matchScore} />}
          <div className="panel rounded-2xl p-6">
            <h2 className="font-display text-xl tracking-tighter mb-3">{t('aboutRole')}</h2>
            <p className="whitespace-pre-wrap leading-relaxed text-fg-soft">{job.description}</p>
          </div>

          {!!job.responsibilities?.length && (
            <div className="panel rounded-2xl p-6">
              <h2 className="font-display text-xl tracking-tighter mb-3">{t('responsibilities')}</h2>
              <ul className="list-disc space-y-2 ps-5 marker:text-accent">
                {job.responsibilities.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {job.skills.length > 0 && (
            <div className="panel rounded-2xl p-6">
              <h2 className="font-display text-xl tracking-tighter mb-3">{t('skills')}</h2>
              <div className="flex flex-wrap gap-1.5">
                {job.skills.map((s) => (
                  <Badge key={s} variant="soft">
                    {s}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {job.benefits && job.benefits.length > 0 && (
            <div className="panel rounded-2xl p-6">
              <h2 className="font-display text-xl tracking-tighter mb-3">{t('benefits')}</h2>
              <ul className="list-disc space-y-2 ps-5 marker:text-accent">
                {job.benefits.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {similar.length > 0 && (
            <div>
              <h2 className="mb-3 text-xl font-semibold tracking-tighter">{t('similar')}</h2>
              <div className="space-y-3">
                {similar.map((j) => (
                  <JobCard key={j._id} job={j} />
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-3 lg:sticky lg:top-24 h-fit">
          <div className="panel rounded-2xl p-5">
            <p className="text-eyebrow mb-3">{t('aboutCompany', { company: job.company?.name ?? '' })}</p>
            {job.company?.description && <p className="text-sm text-muted line-clamp-4">{job.company.description}</p>}
            <div className="mt-3 space-y-1.5 text-xs text-muted">
              {job.company?.industry && <p>{job.company.industry}</p>}
              {job.company?.size && (
                <p className="flex items-center gap-1">
                  <Users2 size={11} /> {t('employees', { size: job.company.size })}
                </p>
              )}
              {job.company?.location && (
                <p className="flex items-center gap-1">
                  <MapPin size={11} /> {job.company.location}
                </p>
              )}
            </div>
            {job.company && (
              <Button variant="panel" size="sm" className="mt-4 w-full" asChild>
                <Link href={`/companies/${job.company.slug}`}>{t('viewCompany')}</Link>
              </Button>
            )}
          </div>
          {user && !isOwner && (
            <Button variant="ghost" size="sm" className="text-muted" onClick={() => setReportOpen(true)}>
              <Flag size={14} /> {t('report')}
            </Button>
          )}
        </aside>
      </div>

      <ReportDialog kind="job" targetId={id} open={reportOpen} onOpenChange={setReportOpen} />
      <ApplyDrawer
        job={job}
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onApplied={() => qc.invalidateQueries({ queryKey: ['my-applications'] })}
      />
    </div>
  );
}
