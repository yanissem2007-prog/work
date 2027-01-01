'use client';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Sparkles,
  FolderGit2,
  Rocket,
  Trophy,
  Globe2,
  ArrowRight,
  Github,
  ExternalLink,
  Bookmark,
  Hammer,
  CheckCircle2
} from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import { GithubConnectModal } from '@/components/projects/GithubConnectModal';
import { aiErrorKey } from '@/lib/errors';
import { cn } from '@/lib/utils';

type Kind = 'portfolio' | 'github' | 'startup' | 'challenge' | 'realworld';
type Status = 'suggested' | 'saved' | 'in_progress' | 'built';

const KINDS: { id: Kind; icon: LucideIcon }[] = [
  { id: 'portfolio', icon: FolderGit2 },
  { id: 'github', icon: Github },
  { id: 'startup', icon: Rocket },
  { id: 'challenge', icon: Trophy },
  { id: 'realworld', icon: Globe2 }
];

const STATUS_KEY: Record<Status, string> = {
  suggested: 'suggested',
  saved: 'saved',
  in_progress: 'inProgress',
  built: 'built'
};

interface Idea {
  _id: string;
  kind: Kind;
  title: string;
  summary: string;
  why?: string;
  stack: string[];
  skills: string[];
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme';
  estimatedWeeks: number;
  deliverables?: string[];
  nextSteps?: string[];
  status: Status;
  repoUrl?: string;
  demoUrl?: string;
  color?: string;
}

export default function ProjectsPage() {
  const qc = useQueryClient();
  const t = useTranslations('projects');
  const tc = useTranslations('common');
  const ts = useTranslations('studio');
  const language = useLocale();
  const [goal, setGoal] = useState('');
  const [selectedKinds, setSelectedKinds] = useState<Kind[]>([]);
  const [statusFilter, setStatusFilter] = useState<Status | 'all'>('all');
  const [ghProjectId, setGhProjectId] = useState<string | null>(null);

  const list = useQuery<Idea[]>({
    queryKey: ['project-ideas', statusFilter],
    queryFn: async () =>
      (
        await api.get('/projects', {
          params: { status: statusFilter === 'all' ? undefined : statusFilter }
        })
      ).data.data
  });

  const suggest = useMutation({
    mutationFn: async () =>
      (
        await api.post('/projects/suggest', {
          goal: goal || undefined,
          kinds: selectedKinds.length ? selectedKinds : undefined,
          language
        })
      ).data.data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-ideas'] });
      toast.success(t('ideasGenerated'));
    },
    onError: (e) => toast.error(ts(aiErrorKey(e)))
  });

  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => api.patch(`/projects/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project-ideas'] })
  });

  function toggleKind(k: Kind) {
    setSelectedKinds((arr) => (arr.includes(k) ? arr.filter((x) => x !== k) : [...arr, k]));
  }

  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative rounded-3xl panel overflow-hidden p-8 sm:p-10"
      >
        <div className="inline-flex items-center gap-1.5 text-2xs uppercase tracking-caps px-3 py-1 rounded-pill bg-accent/10 text-accent">
          <Sparkles size={11} /> {t('eyebrow')}
        </div>
        <h1 className="mt-3 font-display text-4xl md:text-5xl tracking-tightest max-w-2xl">
          {t.rich('title', { accent: (chunks) => <span className="text-accent italic">{chunks}</span> })}
        </h1>
        <p className="mt-2 text-sm text-muted max-w-xl">{t('subtitle')}</p>
      </motion.section>

      {/* Generator */}
      <section className="rounded-lg border border-border bg-bg-elev p-6 sm:p-8">
        <p className="text-eyebrow mb-3">{t('goalLabel')}</p>
        <Input
          variant="panel"
          size="lg"
          placeholder={t('goalPlaceholder')}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
        />

        <p className="text-eyebrow mt-5 mb-2">{t('filterKinds')}</p>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => {
            const on = selectedKinds.includes(k.id);
            return (
              <button
                key={k.id}
                onClick={() => toggleKind(k.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-xs border transition',
                  on ? 'border-accent bg-accent/10 text-accent' : 'border-border bg-surface hover:border-border-strong'
                )}
              >
                <k.icon size={11} /> {t(`kind.${k.id}`)}
              </button>
            );
          })}
        </div>

        <Button onClick={() => suggest.mutate()} loading={suggest.isPending} className="mt-5">
          {suggest.isPending ? t('generating') : t('generate')} <ArrowRight size={14} />
        </Button>
      </section>

      {/* Status filter */}
      <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
        {(['all', 'suggested', 'saved', 'in_progress', 'built'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn(
              'rounded-pill px-3 py-1 text-xs border transition shrink-0 capitalize',
              statusFilter === s
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-border bg-surface hover:border-border-strong'
            )}
          >
            {s === 'all' ? t('status.all') : t(`status.${STATUS_KEY[s]}`)}
          </button>
        ))}
      </div>

      {list.isLoading && (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      )}
      {!list.isLoading && (list.data?.length ?? 0) === 0 && (
        <Card variant="panel" className="text-center py-16">
          <Sparkles size={26} className="mx-auto text-accent" />
          <p className="mt-3 font-medium">{t('empty')}</p>
        </Card>
      )}

      {/* Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.data?.map((idea) => {
          const k = KINDS.find((x) => x.id === idea.kind)!;
          return (
            <div key={idea._id}>
              <Card className="h-full !p-0 overflow-hidden">
                <div className="relative h-14 border-b border-border bg-surface">
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <Badge variant="soft">
                      <k.icon size={11} /> {t(`kind.${k.id}`)}
                    </Badge>
                  </div>
                  <div className="absolute top-3 right-3">
                    <Badge variant="soft" className="capitalize">
                      {t(`difficulty.${idea.difficulty}`)}
                    </Badge>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  <p className="font-display text-lg tracking-tighter leading-tight">{idea.title}</p>
                  <p className="text-sm text-fg-soft line-clamp-3">{idea.summary}</p>
                  {idea.why && (
                    <p className="text-2xs text-accent flex items-start gap-1.5">
                      <Sparkles size={11} className="mt-0.5 shrink-0" /> {idea.why}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-1">
                    {idea.stack.slice(0, 6).map((s) => (
                      <Badge key={s} variant="soft">
                        {s}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-2xs text-muted">
                    <span>{t('estimatedWeeks', { count: idea.estimatedWeeks })}</span>
                    <span className="capitalize">{t(`status.${STATUS_KEY[idea.status]}`)}</span>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-border">
                    {idea.status === 'suggested' && (
                      <Button
                        size="sm"
                        variant="panel"
                        className="flex-1"
                        onClick={() => update.mutate({ id: idea._id, status: 'saved' })}
                      >
                        <Bookmark size={13} /> {tc('save')}
                      </Button>
                    )}
                    {(idea.status === 'saved' || idea.status === 'suggested') && (
                      <Button
                        size="sm"
                        variant="accent"
                        className="flex-1"
                        onClick={() => update.mutate({ id: idea._id, status: 'in_progress' })}
                      >
                        <Hammer size={13} /> {t('build')}
                      </Button>
                    )}
                    {idea.status === 'in_progress' && (
                      <Button
                        size="sm"
                        variant="accent"
                        className="flex-1"
                        onClick={() => update.mutate({ id: idea._id, status: 'built' })}
                      >
                        <CheckCircle2 size={13} /> {t('markBuilt')}
                      </Button>
                    )}
                    {idea.status === 'built' && (
                      <Badge variant="success" dot className="flex-1 justify-center py-1.5">
                        <CheckCircle2 size={12} /> {t('shipped')}
                      </Badge>
                    )}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button size="xs" variant="ghost" className="flex-1" onClick={() => setGhProjectId(idea._id)}>
                      <Github size={11} /> {idea.repoUrl ? t('reconnectRepo') : t('connectGithub')}
                    </Button>
                    {idea.repoUrl && (
                      <a
                        href={idea.repoUrl}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center text-2xs text-accent px-2 py-1 rounded-pill border border-accent/30 hover:bg-accent/10"
                        aria-label={t('openRepo')}
                      >
                        <ExternalLink size={10} />
                      </a>
                    )}
                  </div>
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      <GithubConnectModal
        open={!!ghProjectId}
        onOpenChange={(v) => {
          if (!v) setGhProjectId(null);
        }}
        projectId={ghProjectId ?? ''}
      />
    </div>
  );
}
