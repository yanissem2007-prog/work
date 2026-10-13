'use client';
import {
  Sparkles,
  FileText,
  Briefcase,
  Users,
  Crown,
  Award,
  Trophy,
  Flame,
  Zap,
  UserPlus,
  type LucideIcon
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  Sparkles,
  FileText,
  Briefcase,
  Users,
  Crown,
  Award,
  Trophy,
  Flame,
  Zap,
  UserPlus
};

const TONE = {
  common: 'var(--accent)',
  rare: 'var(--accent)',
  epic: 'var(--stamp)',
  legendary: 'var(--warning)'
} as const;

interface Props {
  name: string;
  description: string;
  icon: string;
  rarity: keyof typeof TONE;
  owned: boolean;
}

/** One achievement in the badge grid; locked badges are dashed and greyed out. */
export function BadgeTile({ name, description, icon, rarity, owned }: Props) {
  const t = useTranslations('badges');
  const Icon = ICONS[icon] ?? Sparkles;
  const tone = TONE[rarity];

  return (
    <div
      className={cn(
        'rounded-lg border p-4 text-center transition-colors',
        owned
          ? 'border-border bg-bg-elev hover:border-border-strong'
          : 'border-dashed border-border bg-surface opacity-60'
      )}
    >
      <div
        className="mx-auto size-12 rounded-md grid place-items-center"
        style={{ background: owned ? tone : 'var(--surface-2)' }}
      >
        <Icon size={20} className={owned ? 'text-white' : 'text-muted'} />
      </div>
      <p className="mt-3 text-sm font-medium">{name}</p>
      <p className="mt-0.5 text-2xs text-muted line-clamp-2 min-h-[1.6em]">{description}</p>
      <p className="mt-2 text-[10px] uppercase tracking-caps" style={{ color: owned ? tone : 'var(--muted)' }}>
        {t(`rarity.${rarity}`)}
      </p>
    </div>
  );
}
