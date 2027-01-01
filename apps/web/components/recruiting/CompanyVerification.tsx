'use client';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';

interface State {
  verified: boolean;
  request: { status: 'pending' | 'approved' | 'refused'; reason?: string } | null;
}

export function CompanyVerification({ slug }: { slug: string }) {
  const t = useTranslations('companies.manage');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const key = ['company-verification', slug];
  const [registryNumber, setRegistryNumber] = useState('');
  const [contact, setContact] = useState('');

  const { data } = useQuery<State>({
    queryKey: key,
    queryFn: async () => (await api.get(`/companies/${slug}/verification`)).data.data
  });
  const ask = useMutation({
    mutationFn: async () =>
      (await api.post(`/companies/${slug}/verification`, { registryNumber, contact })).data.data as State,
    onSuccess: (state) => qc.setQueryData(key, state),
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });
  if (!data) return null;
  const pending = data.request?.status === 'pending';

  return (
    <section aria-labelledby="verification-heading">
      <h2 id="verification-heading" className="text-xl font-semibold tracking-tighter">
        {t('verification')}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted">
        {t(data.verified ? 'isVerified' : pending ? 'isPending' : 'verificationHint')}
      </p>
      {!data.verified && !pending && (
        <>
          {data.request?.status === 'refused' && (
            <p className="mt-3 border-s-2 border-danger ps-3 text-sm">
              {t('wasRefused', { reason: data.request.reason ?? '' })}
            </p>
          )}
          <form
            className="panel mt-4 grid gap-4 rounded-2xl p-5 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask.mutate();
            }}
          >
            <Input
              label={t('registryNumber')}
              required
              minLength={5}
              maxLength={40}
              pattern="[0-9A-Za-z \/\-]+"
              value={registryNumber}
              onChange={(e) => setRegistryNumber(e.target.value)}
            />
            <Input
              label={t('contact')}
              type="email"
              required
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
            <Button type="submit" className="justify-self-start" loading={ask.isPending}>
              {t('ask')}
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
