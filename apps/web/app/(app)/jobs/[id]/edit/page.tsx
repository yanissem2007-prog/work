'use client';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { Job } from '@work/types';
import { JobForm, type JobPayload } from '@/components/jobs/JobForm';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { RECRUITING_ROLES } from '@/lib/roles';

export default function EditJobPage() {
  const t = useTranslations('jobs');
  const router = useRouter();
  const qc = useQueryClient();
  const { id } = useParams<{ id: string }>();
  useAuth({ required: true, roles: RECRUITING_ROLES });

  // From the recruiter's own list, so drafts open too and no view is counted.
  const { data: jobs } = useQuery<Job[]>({
    queryKey: ['my-jobs'],
    queryFn: async () => (await api.get('/jobs/manage/mine')).data.data
  });
  const job = jobs?.find((j) => j._id === id);

  async function save(payload: JobPayload) {
    try {
      await api.patch(`/jobs/${id}`, payload);
      void qc.invalidateQueries({ queryKey: ['my-jobs'] });
      void qc.invalidateQueries({ queryKey: ['job', id] });
      toast.success(t('form.saved'));
      router.push('/jobs/manage');
    } catch (e) {
      toast.error(apiErrorMessage(e, t('form.postFailed')));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-3xl font-semibold tracking-tighter">{t('editJob')}</h1>
      {!jobs && <Skeleton className="h-96 w-full" />}
      {jobs && !job && <p className="text-muted">{t('notFound')}</p>}
      {job && <JobForm key={job._id} job={job} submitLabel={t('form.save')} onSubmit={save} />}
    </div>
  );
}
