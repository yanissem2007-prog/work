'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface JobAlert {
  _id: string;
  /** Same parameters as the address of the jobs page. */
  query: Record<string, string>;
  createdAt: string;
}

const KEY = ['job-alerts'];

export function useJobAlerts(enabled = true) {
  const qc = useQueryClient();
  const onSuccess = (alerts: JobAlert[]) => qc.setQueryData(KEY, alerts);
  const list = useQuery<JobAlert[]>({
    queryKey: KEY,
    enabled,
    queryFn: async () => (await api.get('/jobs/alerts')).data.data
  });
  const create = useMutation({
    mutationFn: async (query: Record<string, string>): Promise<JobAlert[]> =>
      (await api.post('/jobs/alerts', query)).data.data,
    onSuccess
  });
  const remove = useMutation({
    mutationFn: async (id: string): Promise<JobAlert[]> => (await api.delete(`/jobs/alerts/${id}`)).data.data,
    onSuccess
  });
  return { alerts: list.data ?? [], isLoaded: list.isSuccess, create, remove };
}
