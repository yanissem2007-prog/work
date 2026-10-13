'use client';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

export function Stars({
  value,
  size = 14,
  interactive,
  onChange
}: {
  value: number;
  size?: number;
  interactive?: boolean;
  onChange?: (v: number) => void;
}) {
  const t = useTranslations('freelance.stars');
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          disabled={!interactive}
          onClick={() => onChange?.(n)}
          className={cn(
            'transition',
            interactive && 'hover:scale-110 cursor-pointer',
            !interactive && 'cursor-default'
          )}
          aria-label={t('label', { count: n })}
        >
          <Star size={size} className={cn(n <= value ? 'fill-current text-warning' : 'text-muted')} />
        </button>
      ))}
    </div>
  );
}
