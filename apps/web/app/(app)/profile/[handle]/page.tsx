'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  MapPin,
  Link as LinkIcon,
  Briefcase,
  GraduationCap,
  Image as ImageIcon,
  FileText,
  CheckCircle2,
  MessageSquare,
  UserPlus,
  UserCheck
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Post, Profile, User } from '@work/types';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { PostCard } from '@/components/feed/PostCard';
import { BigPlate } from '@/components/plate/BigPlate';
import { formatPlate } from '@/lib/wilayas';
import { useAuthStore } from '@/stores/authStore';
import { cn, formatRelative } from '@/lib/utils';

type Tab = 'posts' | 'about' | 'experience' | 'education' | 'portfolio' | 'cv';

const TABS: Tab[] = ['posts', 'about', 'experience', 'education', 'portfolio', 'cv'];

export default function ProfilePage() {
  const t = useTranslations('profile');
  const tc = useTranslations('common');
  const { handle } = useParams();
  const me = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>('posts');

  const { data: user, isLoading } = useQuery<
    User & { profile: Profile; counts: { followers: number; following: number } }
  >({
    queryKey: ['profile', handle],
    queryFn: async () => (await api.get(`/users/${handle}`)).data.data
  });

  const { data: follow } = useQuery<{ following: boolean }>({
    queryKey: ['is-following', user?.id],
    enabled: !!user?.id && user?.handle !== me?.handle,
    queryFn: async () => (await api.get(`/users/${user!.id}/is-following`)).data.data
  });

  const { data: posts } = useQuery<Post[]>({
    queryKey: ['posts', handle],
    enabled: tab === 'posts',
    queryFn: async () => (await api.get(`/posts/user/${handle}`)).data.data
  });

  const router = useRouter();
  const messageMut = useMutation({
    mutationFn: async () => (await api.post(`/chat/rooms/dm/${user!.id}`)).data.data as { id?: string; _id?: string },
    onSuccess: (room) => router.push(`/messages?room=${room.id ?? room._id}`)
  });

  const followMut = useMutation({
    mutationFn: async () => {
      if (!user) return;
      await api.request({ method: follow?.following ? 'DELETE' : 'POST', url: `/users/follow/${user.id}` });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['is-following', user?.id] });
      qc.invalidateQueries({ queryKey: ['profile', handle] });
    }
  });

  if (isLoading) return <ProfileSkeleton />;
  if (!user) return <p className="text-muted">{t('notFound')}</p>;

  const isMe = me?.handle === user.handle;
  const profile = user.profile ?? {};

  return (
    <div className="space-y-4">
      {/* Cover + identity */}
      <Card variant="surface" size="sm" className="overflow-hidden !p-0">
        <div
          className={cn(
            'relative bg-plate',
            profile.cover || !user.plate ? 'h-32 sm:h-48' : 'p-3 pb-16 sm:p-6 sm:pb-20'
          )}
        >
          {profile.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.cover} alt="" className="w-full h-full object-cover" />
          ) : (
            user.plate && (
              <Link href={`/plates/${formatPlate(user.plate).replace(/ /g, '-')}`}>
                <BigPlate plate={user.plate} tone="white" />
              </Link>
            )
          )}
        </div>
        <div className="relative px-5 sm:px-6 pb-5">
          <div className="-mt-12 sm:-mt-14 flex items-end justify-between">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <div className="rounded-full ring-4 ring-bg-elev">
                <Avatar src={user.avatar} name={user.name} size="xl" />
              </div>
            </motion.div>
            <div className="flex gap-2 mt-2">
              {!isMe && (
                <>
                  <Button size="sm" variant="panel" loading={messageMut.isPending} onClick={() => messageMut.mutate()}>
                    <MessageSquare size={14} /> {tc('message')}
                  </Button>
                  <Button
                    size="sm"
                    variant={follow?.following ? 'panel' : 'accent'}

                    onClick={() => followMut.mutate()}
                  >
                    {follow?.following ? (
                      <>
                        <UserCheck size={14} /> {tc('following')}
                      </>
                    ) : (
                      <>
                        <UserPlus size={14} /> {tc('follow')}
                      </>
                    )}
                  </Button>
                </>
              )}
              {isMe && (
                <Button size="sm" variant="panel" onClick={() => router.push('/settings')}>
                  {t('editProfile')}
                </Button>
              )}
            </div>
          </div>

          <div className="mt-3">
            <h1 className="font-display text-[length:clamp(2.6rem,5vw,4.5rem)] tracking-tighter flex items-center gap-1.5">
              {user.name}
              {user.emailVerified && <CheckCircle2 size={16} className="text-accent" />}
            </h1>
            <p className="text-sm text-muted">
              @{user.handle} · {user.headline ?? t('defaultHeadline')}
            </p>
            <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted">
              {user.location && (
                <span className="flex items-center gap-1">
                  <MapPin size={12} /> {user.location}
                </span>
              )}
              {user.companyName && (
                <span className="flex items-center gap-1">
                  <Briefcase size={12} /> {user.companyName}
                </span>
              )}
              {user.universityName && (
                <span className="flex items-center gap-1">
                  <GraduationCap size={12} /> {user.universityName}
                </span>
              )}
              <span>{t('joined', { time: formatRelative(user.createdAt) })}</span>
            </div>

            <div className="mt-3 flex gap-4 text-sm">
              <span>
                {t.rich('followingCount', {
                  count: user.counts.following,
                  b: (chunks) => <b className="text-fg">{chunks}</b>,
                  muted: (chunks) => <span className="text-muted">{chunks}</span>
                })}
              </span>
              <span>
                {t.rich('followersCount', {
                  count: user.counts.followers,
                  b: (chunks) => <b className="text-fg">{chunks}</b>,
                  muted: (chunks) => <span className="text-muted">{chunks}</span>
                })}
              </span>
            </div>

            {profile.openToWork && (
              <Badge variant="success" dot className="mt-3">
                {t('openToWork')}
              </Badge>
            )}
            {profile.hiring && (
              <Badge variant="accent" dot className="mt-3 ml-2">
                {t('hiring')}
              </Badge>
            )}

            {user.bio && <p className="mt-4 text-sm text-fg-soft max-w-2xl">{user.bio}</p>}

            {user.skills && user.skills.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {user.skills.map((s) => (
                  <Badge key={s} variant="soft">
                    {s}
                  </Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
        {TABS.map((id) => {
          const active = tab === id;
          return (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={cn(
                'relative px-4 py-2.5 text-sm whitespace-nowrap transition',
                active ? 'text-fg' : 'text-muted hover:text-fg'
              )}
            >
              {t(`tabs.${id}`)}
              {active && <motion.span layoutId="profile-tab" className="absolute inset-x-2 -bottom-px h-0.5 bg-fg" />}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div>
        {tab === 'posts' && (
          <div className="space-y-3">
            {posts?.length === 0 && <Empty icon={FileText} text={t('empty.posts')} />}
            {posts?.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
        {tab === 'about' && (
          <Card variant="panel">
            <h3 className="font-display text-lg mb-3">{t('tabs.about')}</h3>
            <p className="text-sm text-fg-soft whitespace-pre-wrap">{user.bio || t('empty.about')}</p>
            {profile.socials && Object.values(profile.socials).some(Boolean) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(profile.socials).map(([k, v]) =>
                  v ? (
                    <a
                      key={k}
                      href={v}
                      target="_blank"
                      rel="noopener"
                      className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                    >
                      <LinkIcon size={12} /> {k}
                    </a>
                  ) : null
                )}
              </div>
            )}
          </Card>
        )}

        {tab === 'experience' && (
          <Card variant="panel">
            {!profile.experience || !profile.experience.length ? (
              <Empty icon={Briefcase} text={t('empty.experience')} />
            ) : (
              <ul className="space-y-5">
                {profile.experience.map((e, i) => (
                  <li key={i} className="flex gap-4">
                    <div className="size-10 rounded-xl bg-accent grid place-items-center shrink-0">
                      <Briefcase size={16} className="text-accent-fg" />
                    </div>
                    <div>
                      <p className="font-medium">
                        {e.role} <span className="text-muted">· {e.company}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {fmt(e.start)} – {e.current ? t('present') : fmt(e.end)}
                        {e.location && ` · ${e.location}`}
                      </p>
                      {e.description && <p className="mt-1 text-sm text-fg-soft">{e.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'education' && (
          <Card variant="panel">
            {!profile.education || !profile.education.length ? (
              <Empty icon={GraduationCap} text={t('empty.education')} />
            ) : (
              <ul className="space-y-5">
                {profile.education.map((e, i) => (
                  <li key={i} className="flex gap-4">
                    <div className="size-10 rounded-xl bg-accent grid place-items-center shrink-0">
                      <GraduationCap size={16} className="text-accent-fg" />
                    </div>
                    <div>
                      <p className="font-medium">{e.school}</p>
                      <p className="text-xs text-muted">{[e.degree, e.field].filter(Boolean).join(' · ')}</p>
                      <p className="text-xs text-muted">
                        {fmt(e.start)} – {fmt(e.end)}
                      </p>
                      {e.description && <p className="mt-1 text-sm text-fg-soft">{e.description}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}

        {tab === 'portfolio' && (
          <div className="grid sm:grid-cols-2 gap-3">
            {(!profile.portfolio || !profile.portfolio.length) && (
              <Card variant="panel" className="sm:col-span-2">
                <Empty icon={ImageIcon} text={t('empty.portfolio')} />
              </Card>
            )}
            {profile.portfolio?.map((p, i) => (
              <Card key={i} variant="panel" interactive>
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt={p.title} className="w-full h-40 object-cover rounded-xl mb-3" />
                )}
                <p className="font-medium">{p.title}</p>
                {p.description && <p className="text-sm text-muted mt-1">{p.description}</p>}
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener"
                    className="text-xs text-accent inline-flex items-center gap-1 mt-2"
                  >
                    <LinkIcon size={12} /> {t('visit')}
                  </a>
                )}
              </Card>
            ))}
          </div>
        )}

        {tab === 'cv' && (
          <Card variant="panel">
            <Empty icon={FileText} text={t('empty.cv')} />
          </Card>
        )}
      </div>
    </div>
  );
}

function Empty({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div className="text-center py-10 text-muted">
      <Icon size={28} />
      <p className="mt-2 text-sm">{text}</p>
    </div>
  );
}

function fmt(d?: string) {
  return d ? new Date(d).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '—';
}

function ProfileSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-56 w-full rounded-2xl" />
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-3 w-72" />
    </div>
  );
}
