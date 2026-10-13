import { describe, it, expect } from 'vitest';
import { formatCompact, formatRelative, formatFull, slugify } from './utils';

describe('slugify', () => {
  it('lowercases and dashes words', () => {
    expect(slugify('Condor Electronics')).toBe('condor-electronics');
  });
  it('strips accents', () => {
    expect(slugify('Algérie Télécom')).toBe('algerie-telecom');
  });
  it('collapses symbols and trims dashes', () => {
    expect(slugify('  NCA -- Rouiba!  ')).toBe('nca-rouiba');
  });
  it('caps the length at 40', () => {
    expect(slugify('a'.repeat(60))).toHaveLength(40);
  });
  it('returns an empty string for non-latin names', () => {
    expect(slugify('سونطراك')).toBe('');
  });
});

describe('formatCompact', () => {
  it('keeps small numbers as-is', () => {
    expect(formatCompact(0)).toBe('0');
    expect(formatCompact(942)).toBe('942');
  });
  it('formats thousands', () => {
    expect(formatCompact(1000)).toBe('1k');
    expect(formatCompact(1240)).toBe('1.2k');
    expect(formatCompact(12400)).toBe('12.4k');
  });
  it('formats millions', () => {
    expect(formatCompact(3_400_000)).toBe('3.4M');
  });
  it('handles null/undefined as 0', () => {
    expect(formatCompact(undefined)).toBe('0');
    expect(formatCompact(null)).toBe('0');
  });
});

describe('formatRelative', () => {
  const ago = (ms: number, locale: string) => formatRelative(new Date(Date.now() - ms), locale);
  it('says now for recent times', () => {
    expect(ago(0, 'en')).toBe('now');
    expect(ago(0, 'fr')).toBe('maintenant');
  });
  it('uses minutes, hours then days', () => {
    expect(ago(5 * 60_000, 'en')).toBe('5 min. ago');
    expect(ago(3 * 3_600_000, 'en')).toBe('3 hr. ago');
    expect(ago(2 * 86_400_000, 'en')).toBe('2 days ago');
  });
  it('speaks the UI language', () => {
    expect(ago(3 * 3_600_000, 'fr')).toMatch(/il y a 3/);
  });
  it('falls back to a date after a week', () => {
    const old = new Date('2026-01-05T12:00:00Z');
    expect(formatRelative(old, 'fr')).toBe(old.toLocaleDateString('fr'));
  });
});

describe('formatFull', () => {
  it('produces a human-readable timestamp', () => {
    const s = formatFull(new Date('2026-01-15T10:30:00'));
    expect(s).toMatch(/2026/);
    expect(s.length).toBeGreaterThan(8);
  });
});
