'use client';
import { useLocale } from 'next-intl';
import { wilayaName } from '@/lib/wilayas';
import { cn } from '@/lib/utils';
import { COLUMNS, TILES } from './tiles';

interface Props {
  label: string;
  /** Open jobs per wilaya code; undefined while loading. */
  counts?: Record<string, number>;
  selected: string | null;
  onSelect: (code: string) => void;
  onHover?: (code: string | null) => void;
  /** "yellow" sits on the plate-yellow page, "paper" inside the app. */
  ground?: 'yellow' | 'paper';
  className?: string;
}

/** Algeria in 58 plates. White plates have openings, outlined ones do not yet. */
export function WilayaMap({ label, counts, selected, onSelect, onHover, ground = 'yellow', className }: Props) {
  const locale = useLocale();
  const yellow = ground === 'yellow';

  return (
    // A map keeps west on the left, in every language.
    <div dir="ltr" className={cn('[container-type:inline-size]', className)}>
      <div
        role="group"
        aria-label={label}
        onMouseLeave={() => onHover?.(null)}
        className="grid gap-[0.7cqw]"
        style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}
      >
        {TILES.map(({ row, col, code }) => {
          const place = { gridRow: row, gridColumn: col };
          if (!code) {
            return (
              <span
                key={`${row}-${col}`}
                aria-hidden
                style={place}
                className={cn('rounded-[0.9cqw]', yellow ? 'bg-plate-ink/[0.07]' : 'bg-surface')}
              />
            );
          }
          const count = counts?.[code] ?? 0;
          const on = code === selected;
          return (
            <button
              key={code}
              type="button"
              style={place}
              aria-pressed={on}
              aria-label={`${code} ${wilayaName(code, locale)}${count ? ` (${count})` : ''}`}
              onClick={() => onSelect(code)}
              onMouseEnter={() => onHover?.(code)}
              onFocus={() => onHover?.(code)}
              onBlur={() => onHover?.(null)}
              className={cn(
                'grid aspect-[4/5] place-items-center rounded-[0.9cqw] border-[max(1.5px,0.32cqw)] font-sign text-[clamp(0.95rem,4.1cqw,3rem)] font-bold leading-none tabular-nums transition-colors sm:aspect-[6/5]',
                on && 'border-plate-ink bg-plate-ink text-plate',
                !on &&
                  count > 0 &&
                  (yellow
                    ? 'border-plate-ink bg-white text-plate-ink hover:bg-plate-ink hover:text-plate'
                    : 'border-plate-ink bg-plate text-plate-ink hover:bg-plate-ink hover:text-plate'),
                !on &&
                  count === 0 &&
                  (yellow
                    ? 'border-plate-ink/45 text-plate-ink/75 hover:border-plate-ink hover:text-plate-ink'
                    : 'border-border-strong text-muted hover:border-fg hover:text-fg')
              )}
            >
              {code}
            </button>
          );
        })}
      </div>
    </div>
  );
}
