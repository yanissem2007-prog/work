'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import { Briefcase, MapPin, Globe2, ExternalLink, CheckCircle2 } from 'lucide-react';
import type { Application, ApplicationStatus } from '@work/types';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { InterviewDetails } from '@/components/jobs/InterviewDetails';
import { formatRelative, cn } from '@/lib/utils';

const FLOW: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offer'];

const STATUS_COLOR: Record<ApplicationStatus, string> = {
  submitted: 'var(--accent)',
  reviewing: 'var(--accent)',
  interview: 'var(--warning)',
  offer: 'var(--success)',
  rejected: 'var(--danger)',
  withdrawn: 'var(--muted)'
};

export default function ApplicationsPage() {
  const t = useTranslations('jobs');
  const tc = useTranslations('common');
  const locale = useLocale();
  const qc = useQueryClient();
  const [leaving, setLeaving] = useState<Application | null>(null);
  const { data: apps = [], isLoading } = useQuery<Application[]>({
    queryKey: ['my-applications'],
    queryFn: async () => (await api.get('/jobs/applications')).data.data
  });

  const withdraw = useMutation({
    mutationFn: (id: string) => api.post(`/jobs/applications/${id}/withdraw`),
    onSuccess: () => {
      setLeaving(null);
      void qc.invalidateQueries({ queryKey: ['my-applications'] });
    },
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl tracking-tighter">{t('myApplications')}</h1>
        <p className="text-sm text-muted mt-1">{t('applicationsSubtitle')}</p>
      </header>

      {isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {!isLoading && apps.length === 0 && (
        <Card variant="panel" className="text-center py-16">
          <Briefcase size={28} className="mx-auto text-muted" />
          <p className="mt-3 font-medium">{t('applicationsEmpty')}</p>
          <Link href="/jobs" className="text-sm text-accent hover:underline">
            {t('browseJobs')}
          </Link>
        </Card>
      )}

      <div className="space-y-3">
        {apps.map((a) => (
          <motion.div
            key={a._id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="panel rounded-2xl p-5"
          >
            <div className="flex items-start gap-4 flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Link href={`/jobs/${a.jobId}`} className="font-medium hover:underline">
                    {a.job?.title ?? t('jobFallback')}
                  </Link>
                  {a.status === 'offer' && <CheckCircle2 size={14} className="text-success" />}
                </div>
                <p className="text-sm text-muted">{a.job?.company?.name ?? '—'}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1">
                    {a.job?.remote ? (
                      <>
                        <Globe2 size={11} /> {t('remote')}
                      </>
                    ) : (
                      <>
                        <MapPin size={11} /> {a.job?.location ?? '—'}
                      </>
                    )}
                  </span>
                  <span>{t('appliedAgo', { time: formatRelative(a.createdAt) })}</span>
                </div>
              </div>

              <Badge variant="soft" dot dotColor={STATUS_COLOR[a.status]} className="capitalize">
                {t(`applicationStatus.${a.status}`)}
              </Badge>

              <Link href={`/jobs/${a.jobId}`}>
                <Badge variant="outline" className="flex items-center gap-1">
                  {t('view')} <ExternalLink size={10} />
                </Badge>
              </Link>
            </div>

            {a.interview && !['rejected', 'withdrawn'].includes(a.status) && (
              <div className="mt-4">
                <InterviewDetails interview={a.interview} />
              </div>
            )}

            {/* Progress rail */}
            {a.status !== 'rejected' && a.status !== 'withdrawn' && (
              <div className="mt-4 flex items-center gap-1">
                {FLOW.map((stage, i) => {
                  const reached = FLOW.indexOf(a.status) >= i;
                  return (
                    <div key={stage} className="flex-1 flex items-center gap-1">
                      <div
                        className={cn('flex-1 h-1 rounded-full transition-colors', reached ? 'bg-accent' : 'bg-border')}
                      />
                      <span className={cn('hidden text-xs shrink-0 sm:inline', reached ? 'text-fg' : 'text-muted')}>
                        {t(`applicationStatus.${stage}`)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <details className="min-w-0 flex-1 text-sm">
                <summary className="cursor-pointer text-accent">{t('history')}</summary>
                <ol className="mt-2 space-y-1.5">
                  {a.timeline.map((step) => (
                    <li key={step.at}>
                      {t(`applicationStatus.${step.status}`)}{' '}
                      <span className="text-muted">{new Date(step.at).toLocaleDateString(locale)}</span>
                      {step.note && <p className="text-muted">{step.note}</p>}
                    </li>
                  ))}
                </ol>
              </details>
              {!['rejected', 'withdrawn'].includes(a.status) && (
                <Button size="sm" variant="ghost" className="text-danger" onClick={() => setLeaving(a)}>
                  {t('withdraw')}
                </Button>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      <Modal
        open={!!leaving}
        onOpenChange={() => setLeaving(null)}
        title={t('withdrawTitle')}
        description={t('withdrawHint')}
        size="sm"
      >
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setLeaving(null)}>
            {tc('cancel')}
          </Button>
          <Button variant="danger" loading={withdraw.isPending} onClick={() => leaving && withdraw.mutate(leaving._id)}>
            {t('withdraw')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
