'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useTranslations } from 'next-intl';
import { Briefcase, Lightbulb, MessageCircleQuestion, FilePenLine, UserCog, MapPin, Sparkles } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

interface Props {
  name: string;
  result: unknown;
}

interface JobMatch {
  id: string;
  href: string;
  title: string;
  company?: string;
  location?: string;
  salaryMin?: number;
  currency?: string;
  type?: string;
  experienceLevel?: string;
}

interface BulletsResult {
  bullets?: string[];
  tip?: string;
}

interface SkillsResult {
  skills?: string[];
}

interface InterviewResult {
  question?: string;
  rubric?: string[];
}

interface ProfileSnapshot {
  user?: { name?: string; handle?: string; headline?: string; skills?: string[] };
  latestCv?: { title?: string };
}

export function ToolResult({ name, result }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="mt-2 panel rounded-2xl p-3 border border-border"
    >
      {name === 'recommendJobs' && <Jobs items={result as JobMatch[]} />}
      {name === 'improveCvBullets' && <Bullets r={result as BulletsResult} />}
      {name === 'suggestSkills' && <Skills r={result as SkillsResult} />}
      {name === 'interviewQuestion' && <Interview r={result as InterviewResult} />}
      {name === 'getMyProfile' && <Profile r={result as ProfileSnapshot | null | undefined} />}
    </motion.div>
  );
}

function Header({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <p className="text-2xs uppercase tracking-caps text-muted mb-2 flex items-center gap-1.5">
      <Icon size={11} /> {label}
    </p>
  );
}

function Jobs({ items }: { items: JobMatch[] }) {
  const t = useTranslations('ai.tools');
  if (!Array.isArray(items) || items.length === 0) {
    return <p className="text-xs text-muted">{t('noMatches')}</p>;
  }
  return (
    <>
      <Header icon={Briefcase} label={t('matchingJobs', { count: items.length })} />
      <ul className="space-y-2">
        {items.map((j) => (
          <li key={j.id}>
            <Link href={j.href} className="block p-2.5 rounded-xl hover:bg-surface-2 transition">
              <p className="text-sm font-medium leading-tight">{j.title}</p>
              <p className="text-xs text-muted">
                {j.company} ·{' '}
                <span className="inline-flex items-center gap-1">
                  <MapPin size={10} /> {j.location ?? '—'}
                </span>
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {j.salaryMin && (
                  <Badge variant="soft" className="text-[10px]">
                    {Math.round(j.salaryMin / 1000)}k+ {j.currency}
                  </Badge>
                )}
                <Badge variant="outline" className="text-[10px] capitalize">
                  {j.type?.replace('-', ' ')}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {j.experienceLevel}
                </Badge>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Bullets({ r }: { r: BulletsResult }) {
  const t = useTranslations('ai.tools');
  return (
    <>
      <Header icon={FilePenLine} label={t('rewriteSuggestions')} />
      <ul className="space-y-1 text-sm">
        {r.bullets?.map((b, i) => (
          <li key={i} className="flex gap-2">
            <span className="text-accent mt-1.5 size-1.5 rounded-full bg-accent shrink-0" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      {r.tip && <p className="mt-2 text-2xs text-muted">{r.tip}</p>}
    </>
  );
}

function Skills({ r }: { r: SkillsResult }) {
  const t = useTranslations('ai.tools');
  return (
    <>
      <Header icon={Lightbulb} label={t('recommendedSkills')} />
      <div className="flex flex-wrap gap-1.5">
        {(r.skills ?? []).map((s) => (
          <Badge key={s} variant="accent">
            {s}
          </Badge>
        ))}
      </div>
    </>
  );
}

function Interview({ r }: { r: InterviewResult }) {
  const t = useTranslations('ai.tools');
  return (
    <>
      <Header icon={MessageCircleQuestion} label={t('practiceQuestion')} />
      <p className="text-sm font-medium">{r.question}</p>
      {r.rubric && (
        <ul className="mt-2 space-y-1 text-xs text-muted">
          {r.rubric.map((b, i) => (
            <li key={i}>• {b}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function Profile({ r }: { r: ProfileSnapshot | null | undefined }) {
  const t = useTranslations('ai.tools');
  return (
    <>
      <Header icon={UserCog} label={t('profileSnapshot')} />
      <p className="text-sm font-medium">
        {r?.user?.name} <span className="text-muted">· @{r?.user?.handle}</span>
      </p>
      <p className="text-xs text-muted">{r?.user?.headline ?? '—'}</p>
      {(r?.user?.skills?.length ?? 0) > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {r?.user?.skills?.map((s) => (
            <Badge key={s} variant="soft">
              {s}
            </Badge>
          ))}
        </div>
      )}
      {r?.latestCv && (
        <p className="mt-2 text-2xs text-muted flex items-center gap-1">
          <Sparkles size={10} className="text-accent" /> {t('latestCv', { title: r.latestCv.title })}
        </p>
      )}
    </>
  );
}
