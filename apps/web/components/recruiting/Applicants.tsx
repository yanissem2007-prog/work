'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { CalendarPlus, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Application, ApplicationStatus } from '@work/types';
import { MessageButton } from '@/components/chat/MessageButton';
import { InterviewDetails } from '@/components/jobs/InterviewDetails';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import { NO_APPLICANT_FILTER, filterApplicants, type ApplicantFilter } from '@/lib/applicants';
import { apiErrorMessage } from '@/lib/errors';
import { InterviewForm } from './InterviewForm';

const STAGES: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offer', 'rejected'];

export function Applicants({ jobId }: { jobId: string }) {
  const t = useTranslations('jobs');
  const [filter, setFilter] = useState(NO_APPLICANT_FILTER);
  const { data: apps = [], isLoading } = useQuery<Application[]>({
    queryKey: ['job-applications', jobId],
    queryFn: async () => (await api.get(`/jobs/${jobId}/applications`)).data.data
  });

  if (isLoading)
    return (
      <div className="grid place-items-center py-6">
        <Spinner size={18} />
      </div>
    );
  if (apps.length === 0) return <p className="py-6 text-center text-sm text-muted">{t('noApplicants')}</p>;

  const shown = filterApplicants(apps, filter);
  return (
    <>
      <FilterBar filter={filter} onChange={setFilter} />
      {shown.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('recruiting.noneMatch')}</p>}
      <ul className="divide-y divide-border">
        {shown.map((a) => (
          <ApplicantRow key={a._id} app={a} />
        ))}
      </ul>
      <p className="border-t border-border px-5 py-3 text-xs text-muted">{t('recruiting.fitNote')}</p>
    </>
  );
}

function FilterBar({ filter, onChange }: { filter: ApplicantFilter; onChange: (f: ApplicantFilter) => void }) {
  const t = useTranslations('jobs');
  return (
    <div className="grid gap-3 border-b border-border p-5 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
      <Input
        label={t('recruiting.find')}
        value={filter.text}
        onChange={(e) => onChange({ ...filter, text: e.target.value })}
      />
      <Select
        label={t('applicationStage')}
        value={filter.status}
        onChange={(e) => onChange({ ...filter, status: e.target.value as ApplicantFilter['status'] })}
      >
        <option value="">{t('recruiting.allStages')}</option>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {t(`applicationStatus.${s}`)}
          </option>
        ))}
      </Select>
      <Select
        label={t('recruiting.sort')}
        value={filter.sort}
        onChange={(e) => onChange({ ...filter, sort: e.target.value as ApplicantFilter['sort'] })}
      >
        <option value="recent">{t('recruiting.sortRecent')}</option>
        <option value="fit">{t('recruiting.sortFit')}</option>
      </Select>
      <Button
        variant={filter.shortlisted ? 'accent' : 'panel'}
        aria-pressed={filter.shortlisted}
        onClick={() => onChange({ ...filter, shortlisted: !filter.shortlisted })}
      >
        <Star size={14} /> {t('recruiting.shortlist')}
      </Button>
    </div>
  );
}

function ApplicantRow({ app }: { app: Application }) {
  const t = useTranslations('jobs');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const [planning, setPlanning] = useState(false);
  const onError = (e: unknown) => toast.error(apiErrorMessage(e, tc('actionFailed')));
  const onSuccess = () => qc.invalidateQueries({ queryKey: ['job-applications', app.jobId] });
  const path = `/jobs/applications/${app._id}`;

  const stage = useMutation({
    mutationFn: (status: ApplicationStatus) => api.patch(`${path}/status`, { status }),
    onSuccess,
    onError
  });
  const shortlist = useMutation({
    mutationFn: (shortlisted: boolean) => api.patch(`${path}/shortlist`, { shortlisted }),
    onSuccess,
    onError
  });
  const cancelInterview = useMutation({ mutationFn: () => api.delete(`${path}/interview`), onSuccess, onError });

  const gone = app.status === 'withdrawn';
  const canInterview = !gone && app.status !== 'rejected';

  return (
    <li className="space-y-3 p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar src={app.applicant?.avatar} name={app.applicant?.name ?? '—'} />
        <div className="min-w-0 flex-1 basis-40">
          <Link href={`/profile/${app.applicant?.handle}`} className="font-medium hover:underline">
            {app.applicant?.name}
          </Link>
          <p className="truncate text-sm text-muted">{app.applicant?.headline ?? app.applicant?.location}</p>
        </div>
        {app.fit && (
          <p className="text-sm">
            <b className="text-lg font-semibold tabular-nums">{app.fit.match}%</b>{' '}
            <span className="text-muted">{t('recruiting.fit')}</span>
          </p>
        )}
        {gone ? (
          <Badge variant="soft">{t('applicationStatus.withdrawn')}</Badge>
        ) : (
          <>
            <Button
              size="icon"
              variant="ghost"
              aria-pressed={!!app.shortlisted}
              aria-label={t('recruiting.shortlistOne', { name: app.applicant?.name ?? '' })}
              disabled={shortlist.isPending}
              onClick={() => shortlist.mutate(!app.shortlisted)}
            >
              <Star size={16} className={app.shortlisted ? 'fill-current text-accent' : undefined} />
            </Button>
            <Select
              aria-label={t('applicationStage')}
              className="w-auto"
              value={app.status}
              disabled={stage.isPending}
              onChange={(e) => stage.mutate(e.target.value as ApplicationStatus)}
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {t(`applicationStatus.${s}`)}
                </option>
              ))}
            </Select>
          </>
        )}
        <MessageButton userId={app.userId} iconOnly aria-label={t('messageApplicant')} />
      </div>

      {app.fit && app.fit.matchedSkills.length + app.fit.missingSkills.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={t('skills')}>
          {app.fit.matchedSkills.map((s) => (
            <li key={s}>
              <Badge variant="success">{s}</Badge>
            </li>
          ))}
          {app.fit.missingSkills.map((s) => (
            <li key={s}>
              <Badge variant="outline">{t('recruiting.notListed', { skill: s })}</Badge>
            </li>
          ))}
        </ul>
      )}

      {app.coverLetter && (
        <details>
          <summary className="cursor-pointer text-sm text-accent">{t('readLetter')}</summary>
          <p className="mt-2 max-w-prose whitespace-pre-wrap leading-relaxed">{app.coverLetter}</p>
        </details>
      )}
      {app.cvUrl && (
        <a
          href={app.cvUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm text-accent hover:underline"
        >
          {t('openCv')}
        </a>
      )}

      {app.interview && !planning && <InterviewDetails interview={app.interview} />}
      {planning ? (
        <InterviewForm
          path={`${path}/interview`}
          current={app.interview}
          onClose={() => setPlanning(false)}
          onSaved={() => {
            setPlanning(false);
            void onSuccess();
          }}
        />
      ) : (
        canInterview && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="panel" onClick={() => setPlanning(true)}>
              <CalendarPlus size={14} /> {t(app.interview ? 'interview.move' : 'interview.plan')}
            </Button>
            {app.interview && (
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                loading={cancelInterview.isPending}
                onClick={() => cancelInterview.mutate()}
              >
                {t('interview.cancel')}
              </Button>
            )}
          </div>
        )
      )}
    </li>
  );
}
