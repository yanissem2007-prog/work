import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

/** Active UI locale, for dates and numbers: the root layout sets <html lang>; falls back to the runtime default. */
export const uiLocale = (): string | undefined =>
  typeof document !== 'undefined' && document.documentElement.lang ? document.documentElement.lang : undefined;

const RELATIVE_STEPS: Array<[limit: number, unit: Intl.RelativeTimeFormatUnit, size: number]> = [
  [3600, 'minute', 60],
  [86400, 'hour', 3600],
  [604800, 'day', 86400]
];

/** Short relative time in the UI language: "now", "5 min ago", "il y a 3 h"… Older than a week → date. */
export const formatRelative = (date: string | Date, locale = uiLocale()) => {
  const d = typeof date === 'string' ? new Date(date) : date;
  const diff = (Date.now() - d.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
  if (diff < 60) return rtf.format(0, 'second');
  for (const [limit, unit, size] of RELATIVE_STEPS) {
    if (diff < limit) return rtf.format(-Math.floor(diff / size), unit);
  }
  return d.toLocaleDateString(locale);
};

/** Full, accessible timestamp for <time title=…> tooltips and screen readers. */
export const formatFull = (date: string | Date) => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleString(uiLocale(), {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const SLUG_MAX = 40;

/**
 * URL slug from a display name: "Algérie Télécom" → "algerie-telecom".
 * Non-Latin names (e.g. Arabic) yield "" — callers must provide a fallback.
 */
export const slugify = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');

/** Compact metric formatting: 942 → "942", 1240 → "1.2k", 3_400_000 → "3.4M". */
export const formatCompact = (n: number | undefined | null): string => {
  const v = n ?? 0;
  if (v < 1000) return String(v);
  if (v < 1_000_000) return `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1).replace(/\.0$/, '')}k`;
  return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1).replace(/\.0$/, '')}M`;
};
