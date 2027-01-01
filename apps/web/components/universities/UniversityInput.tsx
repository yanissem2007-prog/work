'use client';
import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import type { University } from '@work/types';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';

/** Free text, with the institutions already on WORK suggested so names match. */
export function UniversityInput({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const t = useTranslations('universities');
  const listId = useId();
  const { data } = useQuery<University[]>({
    queryKey: ['universities'],
    queryFn: async () => (await api.get('/universities')).data.data
  });
  return (
    <>
      <Input
        label={t('field')}
        value={value}
        list={listId}
        maxLength={120}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {data?.map((u) => (
          <option key={u._id} value={u.universityName} />
        ))}
      </datalist>
    </>
  );
}
