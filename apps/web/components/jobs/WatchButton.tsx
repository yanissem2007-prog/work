'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Bell, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/stores/authStore';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { wilayaName } from '@/lib/wilayas';

const KEY = ['wilayas', 'watching'];

/** Turns alerts for a wilaya on or off. Visitors are sent to sign in and come back. */
export function WatchButton({ wilaya }: { wilaya: string }) {
  const t = useTranslations('jobs.watch');
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const signedIn = useAuthStore((s) => !!s.accessToken);
  const { data: watching = [] } = useQuery<string[]>({
    queryKey: KEY,
    enabled: signedIn,
    queryFn: async () => (await api.get('/wilayas/watching')).data.data
  });
  const on = watching.includes(wilaya);
  const name = wilayaName(wilaya, locale);

  const toggle = useMutation({
    mutationFn: async () =>
      (await api.request({ method: on ? 'DELETE' : 'PUT', url: `/wilayas/${wilaya}/watch` })).data.data as string[],
    onSuccess: (list) => {
      qc.setQueryData(KEY, list);
      toast.success(list.includes(wilaya) ? t('added', { wilaya: name }) : t('removed', { wilaya: name }));
    },
    onError: (e) => toast.error(apiErrorMessage(e, t('failed')))
  });

  return (
    <Button
      variant={on ? 'panel' : 'accent'}
      loading={toggle.isPending}
      aria-pressed={on}
      onClick={() =>
        signedIn ? toggle.mutate() : router.push(`/login?next=${encodeURIComponent(`/jobs?wilaya=${wilaya}`)}`)
      }
    >
      {on ? <BellRing size={17} /> : <Bell size={17} />} {on ? t('on') : t('off')}
    </Button>
  );
}
