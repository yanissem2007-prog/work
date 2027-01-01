'use client';
import { useQuery } from '@tanstack/react-query';
import type { Company } from '@work/types';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { RECRUITING_ROLES } from '@/lib/roles';

/** Companies the signed-in recruiter owns or belongs to. */
export function useMyCompanies() {
  const { user } = useAuth();
  return useQuery<Company[]>({
    queryKey: ['my-companies'],
    enabled: !!user && RECRUITING_ROLES.includes(user.role),
    queryFn: async () => (await api.get('/companies/mine')).data.data
  });
}
