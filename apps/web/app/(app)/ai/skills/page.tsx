'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { StudioPage } from '@/components/ai/StudioPage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useStudio } from '@/hooks/useStudio';

const MIN_ROLE = 2;

interface Gap {
  summary: string;
  strengths: string[];
  gaps: { skill: string; priority: 'high' | 'medium' | 'low'; why: string; firstStep: string }[];
  demand: { jobs: number; skills: { name: string; jobs: number }[] };
}

export default function SkillGapPage() {
  const t = useTranslations('studio.skills');
  const [role, setRole] = useState('');
  const compare = useStudio<{ role: string }, Gap>('skill-gap');
  return (
    <StudioPage title={t('title')} intro={t('intro')}>
      <form
        className="panel flex flex-wrap items-end gap-3 rounded-2xl p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          compare.mutate({ role: role.trim() });
        }}
      >
        <div className="min-w-60 flex-1">
          <Input
            label={t('role')}
            placeholder={t('rolePlaceholder')}
            value={role}
            maxLength={120}
            onChange={(e) => setRole(e.target.value)}
          />
        </div>
        <Button type="submit" variant="accent" loading={compare.isPending} disabled={role.trim().length < MIN_ROLE}>
          {t('submit')}
        </Button>
      </form>
      {compare.data && <Result result={compare.data} role={compare.variables?.role ?? ''} />}
    </StudioPage>
  );
}

function Result({ result, role }: { result: Gap; role: string }) {
  const t = useTranslations('studio.skills');
  const { demand, gaps, strengths, summary } = result;
  return (
    <section aria-live="polite" className="panel space-y-10 rounded-2xl p-5 sm:p-8">
      <p className="max-w-2xl text-lg leading-relaxed">{summary}</p>

      {gaps.length > 0 && (
        <div>
          <h2 className="text-xl font-semibold tracking-tighter">{t('gaps')}</h2>
          <ol className="mt-3 divide-y divide-border">
            {gaps.map((gap) => (
              <li key={gap.skill} className="grid gap-2 py-4 sm:grid-cols-[12rem_1fr] sm:gap-8">
                <div>
                  <p className="font-medium">{gap.skill}</p>
                  <Badge variant="soft">{t(`priority.${gap.priority}`)}</Badge>
                </div>
                <div>
                  <p className="text-muted">{gap.why}</p>
                  <p className="mt-1">{gap.firstStep}</p>
                </div>
              </li>
            ))}
          </ol>
          <Link
            href={`/roadmap?goal=${encodeURIComponent(role)}`}
            className="mt-4 inline-flex items-center gap-2 font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('plan')} <ArrowRight size={15} className="rtl:rotate-180" />
          </Link>
        </div>
      )}

      <div className="grid gap-10 sm:grid-cols-2">
        {strengths.length > 0 && (
          <div>
            <h2 className="text-xl font-semibold tracking-tighter">{t('strengths')}</h2>
            <ul className="mt-3 list-disc space-y-1.5 ps-5 marker:text-accent">
              {strengths.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h2 className="text-xl font-semibold tracking-tighter">{t('demand')}</h2>
          <p className="mt-1 text-sm text-muted">{t('demandHint', { count: demand.jobs })}</p>
          <ul className="mt-3 space-y-3">
            {demand.skills.map((skill) => (
              <li key={skill.name}>
                <span className="flex justify-between gap-3">
                  {skill.name}
                  <span className="tabular-nums text-muted">
                    {skill.jobs}/{demand.jobs}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{ width: `${(skill.jobs / demand.jobs) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
