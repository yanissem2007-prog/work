'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import type { Role } from '@work/types';
import { AiUsage } from '@/components/moderation/AiUsage';
import { VerificationQueue } from '@/components/moderation/VerificationQueue';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { formatRelative } from '@/lib/utils';

interface Report {
  _id: string;
  kind: 'post' | 'comment' | 'user' | 'job';
  reason: string;
  details?: string;
  preview: string | null;
  createdAt: string;
}

const MODERATORS: Role[] = ['moderator', 'admin'];

export default function ModerationPage() {
  const t = useTranslations('moderation');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const { user } = useAuth({ required: true, roles: MODERATORS });

  const { data: reports, isError } = useQuery<Report[]>({
    queryKey: ['reports'],
    queryFn: async () => (await api.get('/reports')).data.data
  });
  const decide = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'dismiss' | 'remove' }) =>
      api.patch(`/reports/${id}`, { action }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports'] }),
    onError: (e) => toast.error(apiErrorMessage(e, tc('actionFailed')))
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tighter">{t('title')}</h1>
        <p className="mt-1 text-muted">{t('subtitle')}</p>
      </header>
      {isError && <p className="text-danger">{tc('actionFailed')}</p>}
      {!reports && !isError && <Skeleton className="h-32 w-full" />}
      {reports?.length === 0 && <p className="panel rounded-2xl p-10 text-center text-muted">{t('empty')}</p>}
      <ul className="space-y-3">
        {reports?.map((r) => (
          <li key={r._id} className="panel rounded-2xl p-5">
            <p className="text-sm text-muted">
              {t(`kinds.${r.kind}`)}, {t(`reasons.${r.reason}`)}, {formatRelative(r.createdAt)}
            </p>
            <p className="mt-2 line-clamp-4 whitespace-pre-wrap">{r.preview ?? t('gone')}</p>
            {r.details && <p className="mt-3 border-s-2 border-border ps-3 text-sm">{r.details}</p>}
            <div className="mt-4 flex gap-2">
              <Button
                size="sm"
                variant="panel"
                disabled={decide.isPending}
                onClick={() => decide.mutate({ id: r._id, action: 'dismiss' })}
              >
                {t('dismiss')}
              </Button>
              {r.kind !== 'user' && (
                <Button
                  size="sm"
                  variant="danger"
                  disabled={decide.isPending}
                  onClick={() => decide.mutate({ id: r._id, action: 'remove' })}
                >
                  {t('remove')}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {user && MODERATORS.includes(user.role) && (
        <>
          <VerificationQueue />
          <AiUsage />
        </>
      )}
    </div>
  );
}
