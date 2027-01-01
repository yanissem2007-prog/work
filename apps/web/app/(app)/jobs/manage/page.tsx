'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Plus, Eye, Users2, ChevronDown, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Applicants } from '@/components/recruiting/Applicants';
import { CompanyLinks } from '@/components/recruiting/CompanyLinks';
import { apiErrorMessage } from '@/lib/errors';
import { RECRUITING_ROLES } from '@/lib/roles';
import type { Job } from '@work/types';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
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
      <CompanyLinks />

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
            <Applicants jobId={job._id} />
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
