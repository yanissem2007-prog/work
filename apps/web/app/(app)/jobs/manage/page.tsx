'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Plus, Eye, Users2, ChevronDown, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { MessageButton } from '@/components/chat/MessageButton';
import { Select } from '@/components/ui/Select';
import { apiErrorMessage } from '@/lib/errors';
import { RECRUITING_ROLES } from '@/lib/roles';
import type { Application, Job, ApplicationStatus } from '@work/types';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Spinner } from '@/components/ui/Spinner';
import { formatRelative, cn } from '@/lib/utils';

export default function ManageJobsPage() {
  useAuth({ required: true, roles: RECRUITING_ROLES });
  const t = useTranslations('jobs');

  const { data: jobs = [], isLoading } = useQuery<Job[]>({
    queryKey: ['my-jobs'],
    queryFn: async () => (await api.get('/jobs/manage/mine')).data.data
  });

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between">
        <div>
          <h1 className="font-display text-3xl tracking-tighter">{t('manageTitle')}</h1>
          <p className="text-sm text-muted mt-1">{t('manageSubtitle')}</p>
        </div>
        <Button variant="accent" asChild>
          <Link href="/jobs/new">
            <Plus size={14} /> {t('newJob')}
          </Link>
        </Button>
      </header>

      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}

      {!isLoading && jobs.length === 0 && (
        <Card variant="panel" className="text-center py-16">
          <p className="font-medium">{t('manageEmpty')}</p>
          <p className="text-sm text-muted mt-1">{t('manageEmptyHint')}</p>
        </Card>
      )}

      <div className="space-y-3">
        {jobs.map((j) => (
          <JobRow key={j._id} job={j} />
        ))}
      </div>
    </div>
  );
}

function JobRow({ job }: { job: Job }) {
  const t = useTranslations('jobs');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const isOpen = job.status === 'open';

  const setStatus = useMutation({
    mutationFn: (status: Job['status']) => api.patch(`/jobs/${job._id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-jobs'] }),
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  return (
    <article className="panel rounded-2xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 p-5">
        <button
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 basis-64 items-center gap-3 text-start"
        >
          <ChevronDown size={18} className={cn('shrink-0 text-muted transition-transform', open && 'rotate-180')} />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{job.title}</span>
              <Badge variant={isOpen ? 'success' : 'soft'} dot>
                {t(`jobStatus.${job.status}`)}
              </Badge>
            </span>
            <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
              <span>{formatRelative(job.createdAt)}</span>
              <span>{t('views', { count: job.viewsCount ?? 0 })}</span>
              <span className="flex items-center gap-1">
                <Users2 size={13} /> {t('applicants', { count: job.applicantsCount ?? 0 })}
              </span>
            </span>
          </span>
        </button>
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" asChild>
            <Link href={`/jobs/${job._id}`} aria-label={t('view')}>
              <Eye size={16} />
            </Link>
          </Button>
          <Button size="icon" variant="ghost" asChild>
            <Link href={`/jobs/${job._id}/edit`} aria-label={t('editJob')}>
              <Pencil size={16} />
            </Link>
          </Button>
          <Button
            size="sm"
            variant="panel"
            loading={setStatus.isPending}
            onClick={() => setStatus.mutate(isOpen ? 'closed' : 'open')}
          >
            {t(isOpen ? 'closeJob' : 'reopenJob')}
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-border"
          >
            <ApplicantsList jobId={job._id} />
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

const STATUS_FLOW: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offer', 'rejected'];

function ApplicantsList({ jobId }: { jobId: string }) {
  const t = useTranslations('jobs');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const { data: apps = [], isLoading } = useQuery<Application[]>({
    queryKey: ['job-applications', jobId],
    queryFn: async () => (await api.get(`/jobs/${jobId}/applications`)).data.data
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ApplicationStatus }) =>
      api.patch(`/jobs/applications/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['job-applications', jobId] }),
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  if (isLoading)
    return (
      <div className="grid place-items-center py-6">
        <Spinner size={18} />
      </div>
    );
  if (apps.length === 0) return <p className="text-center text-sm text-muted py-6">{t('noApplicants')}</p>;

  return (
    <div className="divide-y divide-border">
      {apps.map((a) => (
        <div key={a._id} className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <Avatar src={a.applicant?.avatar} name={a.applicant?.name ?? '—'} />
            <div className="min-w-0 flex-1 basis-40">
              <Link href={`/profile/${a.applicant?.handle}`} className="font-medium hover:underline">
                {a.applicant?.name}
              </Link>
              <p className="truncate text-sm text-muted">{a.applicant?.headline ?? a.applicant?.location}</p>
            </div>
            {a.status === 'withdrawn' ? (
              <Badge variant="soft">{t('applicationStatus.withdrawn')}</Badge>
            ) : (
              <Select
                aria-label={t('applicationStage')}
                className="w-auto"
                value={a.status}
                disabled={updateStatus.isPending}
                onChange={(e) => updateStatus.mutate({ id: a._id, status: e.target.value as ApplicationStatus })}
              >
                {STATUS_FLOW.map((s) => (
                  <option key={s} value={s}>
                    {t(`applicationStatus.${s}`)}
                  </option>
                ))}
              </Select>
            )}
            <MessageButton userId={a.userId} iconOnly aria-label={t('messageApplicant')} />
          </div>
          {a.coverLetter && (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-accent">{t('readLetter')}</summary>
              <p className="mt-2 max-w-prose whitespace-pre-wrap leading-relaxed">{a.coverLetter}</p>
            </details>
          )}
          {a.cvUrl && (
            <a
              href={a.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-sm text-accent hover:underline"
            >
              {t('openCv')}
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
