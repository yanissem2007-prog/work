'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users2 } from 'lucide-react';
import { api } from '@/lib/api';
import type { Channel, Community } from '@work/types';
import { ServerRail } from '@/components/communities/ServerRail';
import { ChannelSidebar } from '@/components/communities/ChannelSidebar';
import { ChannelView } from '@/components/communities/ChannelView';
import { MemberList } from '@/components/communities/MemberList';
import { CreateChannelModal } from '@/components/communities/CreateChannelModal';
import { CreateCommunityModal } from '@/components/communities/CreateCommunityModal';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { CommunityInfoModal, Rules } from '@/components/communities/CommunityInfoModal';
import { apiErrorMessage } from '@/lib/errors';

export default function CommunityPage() {
  const t = useTranslations('communities');
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [createCommunityOpen, setCreateCommunityOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  // Phones show either the channel list or the conversation.
  const [listOpen, setListOpen] = useState(false);
  const invite = useSearchParams().get('invite') ?? undefined;

  const { data: community, isLoading } = useQuery<Community>({
    queryKey: ['community', slug],
    queryFn: async () => (await api.get(`/communities/${slug}`)).data.data
  });

  useEffect(() => {
    if (community?.channels && !activeChannelId) {
      const first = [...community.channels].sort((a, b) => a.position - b.position)[0];
      if (first) setActiveChannelId(first._id);
    }
  }, [community, activeChannelId]);

  if (isLoading)
    return (
      <div className="grid place-items-center min-h-[60dvh]">
        <Spinner />
      </div>
    );
  if (!community) return <p className="text-muted">{t('notFound')}</p>;

  const inviteOnly = community.visibility === 'private' && !invite;
  async function join() {
    try {
      await api.post(`/communities/${slug}/join`, { code: invite });
      void qc.invalidateQueries({ queryKey: ['community', slug] });
      void qc.invalidateQueries({ queryKey: ['communities'] });
    } catch (e) {
      toast.error(apiErrorMessage(e, t('joinFailed')));
    }
  }

  // Not a member yet → join CTA
  if (!community.viewer?.role) {
    return (
      <div className="app-canvas grid place-items-center">
        <div className="panel rounded-3xl p-10 max-w-md text-center">
          <div
            className="size-16 rounded-2xl bg-accent mx-auto grid place-items-center mb-5"
            style={{
              background: community.accent ? community.accent : undefined
            }}
          >
            <Users2 size={22} className="text-white" />
          </div>
          <h1 className="font-display text-3xl tracking-tighter">{community.name}</h1>
          <p className="text-sm text-muted mt-2">{community.description}</p>
          <p className="text-xs text-muted mt-3">{t('members', { count: community.membersCount })}</p>
          <div className="mt-5 text-start text-sm">
            <Rules rules={community.rules} />
          </div>
          <Button
            variant="accent"

            className="mt-6 w-full"
            disabled={inviteOnly}
            onClick={join}
          >
            {t(inviteOnly ? 'inviteOnly' : 'joinCommunity')}
          </Button>
        </div>
      </div>
    );
  }

  const activeChannel: Channel | undefined = community.channels.find((c) => c._id === activeChannelId);

  return (
    <div className="app-canvas flex bg-bg-elev/30">
      <ServerRail onCreate={() => setCreateCommunityOpen(true)} />
      <ChannelSidebar
        community={community}
        activeChannelId={activeChannelId ?? undefined}
        open={listOpen}
        onSelect={(ch) => {
          setActiveChannelId(ch._id);
          setListOpen(false);
        }}
        onCreateChannel={() => setCreateChannelOpen(true)}
        onInfo={() => setInfoOpen(true)}
      />
      {activeChannel ? (
        !listOpen && <ChannelView community={community} channel={activeChannel} onBack={() => setListOpen(true)} />
      ) : (
        <div className="flex-1 grid place-items-center text-muted text-sm">{t('pickChannel')}</div>
      )}
      <MemberList community={community} />

      {infoOpen && <CommunityInfoModal community={community} open onOpenChange={setInfoOpen} />}
      <CreateChannelModal
        open={createChannelOpen}
        onOpenChange={setCreateChannelOpen}
        slug={slug}
        onCreated={() => qc.invalidateQueries({ queryKey: ['community', slug] })}
      />
      <CreateCommunityModal
        open={createCommunityOpen}
        onOpenChange={setCreateCommunityOpen}
        onCreated={(s) => router.push(`/communities/${s}`)}
      />
    </div>
  );
}
