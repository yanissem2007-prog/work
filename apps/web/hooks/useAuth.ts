'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';
import type { Role, User } from '@work/types';

/**
 * True once the persisted session has been read back from localStorage.
 * Before that the store reports "no token" even for signed-in users, so
 * redirect decisions must wait for it.
 */
export function useAuthHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => useAuthStore.persist.onFinishHydration(onChange),
    () => useAuthStore.persist.hasHydrated(),
    () => false
  );
}

export function useAuth({ required = false, roles }: { required?: boolean; roles?: Role[] } = {}) {
  const router = useRouter();
  const hydrated = useAuthHydrated();
  const { user, accessToken, setUser } = useAuthStore();

  const { data, isLoading, error } = useQuery({
    queryKey: ['auth', 'me'],
    enabled: !!accessToken,
    queryFn: async () => (await api.get<{ data: User }>('/auth/me')).data.data,
    staleTime: 5 * 60_000
  });

  useEffect(() => {
    if (data) setUser(data);
  }, [data, setUser]);

  useEffect(() => {
    if (!required || !hydrated) return;
    if (!accessToken) router.replace('/login');
    else if (roles && user && !roles.includes(user.role)) router.replace('/feed');
  }, [required, hydrated, accessToken, roles, user, router]);

  return { user: data ?? user, isLoading: !hydrated || isLoading, error };
}
