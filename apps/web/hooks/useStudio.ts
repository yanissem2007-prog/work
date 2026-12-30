'use client';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { api } from '@/lib/api';

/** Calls one AI studio tool in the reader's language and explains failures. */
export function useStudio<Input extends object, Output>(path: string) {
  const t = useTranslations('studio');
  const language = useLocale();
  return useMutation<Output, unknown, Input>({
    mutationFn: async (input) => (await api.post(`/ai/studio/${path}`, { ...input, language })).data.data,
    onError: (e) => {
      const status = isAxiosError(e) ? e.response?.status : undefined;
      if (status === 503) toast.error(t('unavailable'));
      else if (status === 429) toast.error(t('tooMany'));
      else toast.error(t('failed'));
    }
  });
}
