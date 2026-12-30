import { cn } from '@/lib/utils';

/** The W is a career line: it dips, recovers, and ends higher than it started. */
export const CAREER_LINE = 'M5 10 L10 22 L15.5 13.5 L20.5 21 L27 6';

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-7 shrink-0', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#5b3df5" />
      <path d={CAREER_LINE} fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)} dir="ltr">
      <LogoMark />
      <span className="font-display text-lg font-semibold leading-none tracking-snug">WORK</span>
    </span>
  );
}
