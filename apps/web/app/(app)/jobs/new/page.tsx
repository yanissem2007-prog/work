'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { Company } from '@work/types';
import { useAuth } from '@/hooks/useAuth';
import { useAuthStore } from '@/stores/authStore';
import { CreateCompanyInline } from '@/components/jobs/CreateCompanyInline';
import { JobForm, type JobPayload } from '@/components/jobs/JobForm';
import { Card } from '@/components/ui/Card';
import { api } from '@/lib/api';
import { apiErrorCode, apiErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { RECRUITING_ROLES } from '@/lib/roles';

export default function NewJobPage() {
  const t = useTranslations('jobs');
  const router = useRouter();
  const qc = useQueryClient();
  useAuth({ required: true, roles: RECRUITING_ROLES });
  const companyName = useAuthStore((s) => s.user?.companyName);
  const [companyId, setCompanyId] = useState('');

  const { data: companies } = useQuery<Company[]>({
    queryKey: ['companies', 'mine'],
    queryFn: async () => (await api.get('/companies/mine')).data.data
  });

  // Nothing to choose when there is a single company.
  useEffect(() => {
    if (companies?.length === 1) setCompanyId(companies[0]._id);
  }, [companies]);

  async function publish(payload: JobPayload) {
    try {
      const { data } = await api.post('/jobs', { ...payload, companyId });
      toast.success(t('form.posted'));
      void qc.invalidateQueries({ queryKey: ['agent-brief'] });
      void qc.invalidateQueries({ queryKey: ['my-jobs'] });
      router.push(`/jobs/${data.data._id}`);
    } catch (e) {
      toast.error(apiErrorCode(e) === 'DUPLICATE_JOB' ? t('form.duplicate') : apiErrorMessage(e, t('form.postFailed')));
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tighter">{t('postJob')}</h1>
        <p className="mt-1 text-muted">{t('form.subtitle')}</p>
      </header>

      {companies?.length === 0 && (
        <CreateCompanyInline
          defaultName={companyName}
          onCreated={(c) => {
            qc.setQueryData<Company[]>(['companies', 'mine'], [c]);
            void qc.invalidateQueries({ queryKey: ['agent-brief'] });
            setCompanyId(c._id);
          }}
        />
      )}

      {!!companies?.length && (
        <Card variant="panel">
          <p className="mb-3 font-medium">{t('form.company')}</p>
          <div className="flex flex-wrap gap-2">
            {companies.map((c) => (
              <button
                key={c._id}
                aria-pressed={companyId === c._id}
                onClick={() => setCompanyId(c._id)}
                className={cn(
                  'rounded-xl border px-4 py-2 text-sm transition-colors',
                  companyId === c._id ? 'border-accent bg-accent/10 text-accent' : 'border-border hover:bg-surface'
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </Card>
      )}

      <JobForm submitLabel={t('form.publish')} disabled={!companyId} onSubmit={publish} />
    </div>
  );
}
