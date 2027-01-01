'use client';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** AI requests the member made today, out of what a day allows. */
export const useAiUsage = () =>
  useQuery<{ used: number; limit: number }>({
    queryKey: ['ai-usage'],
    queryFn: async () => (await api.get('/ai/usage')).data.data
  });
