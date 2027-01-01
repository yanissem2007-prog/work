'use client';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useAiUsage } from '@/hooks/useAiUsage';
import { api } from '@/lib/api';

interface Props {
  title: string;
  intro: string;
  children: React.ReactNode;
}

/** Frame of an AI tool. Says plainly when no model is connected instead of showing sample output. */
export function StudioPage({ title, intro, children }: Props) {
  const t = useTranslations('studio');
  const { data: usage } = useAiUsage();
  const { data } = useQuery<{ enabled: boolean }>({
    queryKey: ['ai-status'],
    staleTime: 5 * 60_000,
    queryFn: async () => (await api.get('/ai/studio/status')).data.data
  });

  return (
    <div className="space-y-6">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tighter">{title}</h1>
        <p className="mt-2 text-muted">{intro}</p>
      </header>
      {data?.enabled === false && (
        <p role="status" className="rounded-xl border border-warning/40 bg-warning/10 px-4 py-3">
          {t('unavailable')}
        </p>
      )}
      {children}
      <p className="text-sm text-muted">
        {t('disclaimer')} {usage && t('usage', usage)}{' '}
        <Link href="/settings?tab=ai" className="text-accent underline-offset-4 hover:underline">
          {t('settings')}
        </Link>
      </p>
    </div>
  );
}

/** Score out of 100 as a bar with its number, so colour is never the only signal. */
export function ScoreBar({ label, score, comment }: { label: string; score: number; comment?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted">{score}/100</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-accent" style={{ width: `${score}%` }} />
      </div>
      {comment && <p className="mt-2 text-sm leading-relaxed text-muted">{comment}</p>}
    </div>
  );
}
