'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { aiErrorKey } from '@/lib/errors';

/** Calls one AI studio tool in the reader's language and explains failures. */
export function useStudio<Input extends object, Output>(path: string) {
  const t = useTranslations('studio');
  const language = useLocale();
  const qc = useQueryClient();
  return useMutation<Output, unknown, Input>({
    mutationFn: async (input) => (await api.post(`/ai/studio/${path}`, { ...input, language })).data.data,
    onError: (e) => toast.error(t(aiErrorKey(e))),
    onSettled: () => qc.invalidateQueries({ queryKey: ['ai-usage'] })
  });
}
