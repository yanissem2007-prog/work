'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { apiErrorCode } from '@/lib/errors';

export interface TeamMember {
  id: string;
  handle: string;
  name: string;
  avatar?: string;
  headline?: string;
  owner: boolean;
}

/** Refusals worth explaining. */
const KNOWN = ['NO_SUCH_MEMBER', 'NOT_A_RECRUITER', 'TEAM_FULL'];

interface Props {
  slug: string;
  members: TeamMember[];
  isOwner: boolean;
  selfId?: string;
}

export function CompanyTeam({ slug, members, isOwner, selfId }: Props) {
  const t = useTranslations('companies.manage');
  const tc = useTranslations('common');
  const qc = useQueryClient();
  const router = useRouter();
  const [handle, setHandle] = useState('');
  const onError = (e: unknown) => {
    const code = apiErrorCode(e) ?? '';
    toast.error(KNOWN.includes(code) ? t(`errors.${code}`) : tc('actionFailed'));
  };

  const add = useMutation({
    mutationFn: async () => (await api.post(`/companies/${slug}/team`, { handle })).data.data as TeamMember[],
    onSuccess: (team) => {
      qc.setQueryData(['company-team', slug], team);
      setHandle('');
    },
    onError
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/companies/${slug}/team/${id}`),
    onSuccess: (_res, id) => {
      void qc.invalidateQueries({ queryKey: ['my-companies'] });
      if (id === selfId) router.push('/jobs/manage');
      else void qc.invalidateQueries({ queryKey: ['company-team', slug] });
    },
    onError
  });

  return (
    <section aria-labelledby="team-heading">
      <h2 id="team-heading" className="text-xl font-semibold tracking-tighter">
        {t('team')}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-muted">{t('teamHint')}</p>
      <ul className="panel mt-4 divide-y divide-border rounded-2xl">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3">
            <Avatar src={m.avatar} name={m.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{m.name}</p>
              <p className="truncate text-sm text-muted">
                <bdi>@{m.handle}</bdi>
              </p>
            </div>
            {m.owner && <Badge variant="soft">{t('owner')}</Badge>}
            {!m.owner && (isOwner || m.id === selfId) && (
              <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(m.id)}>
                {t(m.id === selfId ? 'leave' : 'removeMember')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {isOwner && (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
          }}
        >
          <div className="min-w-0 flex-1 basis-60">
            <Input label={t('addMember')} required value={handle} onChange={(e) => setHandle(e.target.value)} />
          </div>
          <Button type="submit" loading={add.isPending}>
            {t('add')}
          </Button>
        </form>
      )}
    </section>
  );
}
