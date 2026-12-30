import { cn } from '@/lib/utils';

const SIZES = {
  sm: 'h-6 min-w-8 rounded-[4px] border-[1.5px] px-1 text-[1.05rem]',
  md: 'h-10 min-w-14 rounded-md border-2 px-1.5 text-[1.7rem]',
  lg: 'h-14 min-w-20 rounded-lg border-[3px] px-2.5 text-[2.6rem]',
  xl: 'h-24 min-w-36 rounded-xl border-4 px-4 text-[4.75rem]'
} as const;

const TONES = {
  yellow: 'bg-plate text-plate-ink border-plate-ink',
  white: 'bg-white text-plate-ink border-plate-ink',
  ink: 'bg-plate-ink text-plate border-plate-ink'
} as const;

interface PlateProps extends React.HTMLAttributes<HTMLSpanElement> {
  size?: keyof typeof SIZES;
  tone?: keyof typeof TONES;
}

/** A licence plate. Carries wilaya codes, scores and the logo. */
export function Plate({ size = 'md', tone = 'yellow', className, ...props }: PlateProps) {
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center font-sign font-bold tabular-nums',
        SIZES[size],
        TONES[tone],
        className,
        // Last: tailwind-merge drops a leading that comes before a font size.
        'leading-none'
      )}
      {...props}
    />
  );
}

export function Logo({ tone, className }: Pick<PlateProps, 'tone' | 'className'>) {
  return (
    <Plate size="sm" tone={tone} className={cn('h-8 px-2 text-2xl', className)}>
      WORK
    </Plate>
  );
}
