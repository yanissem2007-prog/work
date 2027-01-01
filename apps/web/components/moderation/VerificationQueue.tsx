'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { Company } from '@work/types';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { formatRelative } from '@/lib/utils';

interface Request {
  _id: string;
  registryNumber: string;
  contact: string;
  createdAt: string;
  company: Pick<Company, 'name' | 'slug' | 'website' | 'location'> | null;
}

/** Companies asking for the badge, oldest first. */
export function VerificationQueue() {
  const t = useTranslations('moderation.companies');
  const { data: requests = [] } = useQuery<Request[]>({
    queryKey: ['verifications'],
    queryFn: async () => (await api.get('/companies/verifications')).data.data
  });
  return (
    <section aria-labelledby="verifications-heading" className="space-y-3">
      <h2 id="verifications-heading" className="text-xl font-semibold tracking-tighter">
        {t('title')}
      </h2>
      <p className="max-w-prose text-sm text-muted">{t('hint')}</p>
      {requests.length === 0 && <p className="panel rounded-2xl p-10 text-center text-muted">{t('empty')}</p>}
      <ul className="space-y-3">
        {requests.map((r) => (
          <RequestRow key={r._id} request={r} />
        ))}
      </ul>
    </section>
  );
}

function RequestRow({ request }: { request: Request }) {
  const t = useTranslations('moderation.companies');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const { company } = request;
  const decide = useMutation({
    mutationFn: (approve: boolean) =>
      api.patch(`/companies/verifications/${request._id}`, { approve, reason: reason.trim() || undefined }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['verifications'] }),
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });
  if (!company) return null;

  return (
    <li className="panel space-y-4 rounded-2xl p-5">
      <div>
        <Link href={`/companies/${company.slug}`} className="font-medium hover:underline">
          {company.name}
        </Link>
        <p className="text-sm text-muted">
          {[company.location, company.website, formatRelative(request.createdAt)].filter(Boolean).join(' · ')}
        </p>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted">{t('registryNumber')}</dt>
          <dd className="font-medium" dir="ltr">
            {request.registryNumber}
          </dd>
        </div>
        <div>
          <dt className="text-muted">{t('contact')}</dt>
          <dd className="break-words font-medium">{request.contact}</dd>
        </div>
      </dl>
      <Input label={t('reason')} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="flex gap-2">
        <Button size="sm" variant="accent" disabled={decide.isPending} onClick={() => decide.mutate(true)}>
          {t('approve')}
        </Button>
        <Button
          size="sm"
          variant="panel"
          disabled={decide.isPending || !reason.trim()}
          onClick={() => decide.mutate(false)}
        >
          {t('refuse')}
        </Button>
      </div>
    </li>
  );
}
