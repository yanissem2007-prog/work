import { expect, it } from 'vitest';
import { WILAYAS, getWilaya } from '@/lib/wilayas';
import { COLUMNS, TILES } from './tiles';

const placed = TILES.filter((t) => t.code);

it('places each wilaya exactly once, one per tile', () => {
  expect(placed.map((t) => t.code).sort()).toEqual(WILAYAS.map((w) => w.code).sort());
  expect(new Set(TILES.map((t) => `${t.row}:${t.col}`)).size).toBe(TILES.length);
  expect(Math.max(...TILES.map((t) => t.col))).toBeLessThanOrEqual(COLUMNS);
});

it('stays true to geography: tiles further down are, on average, further south', () => {
  const rows = new Map<number, typeof placed>();
  for (const t of placed) rows.set(t.row, [...(rows.get(t.row) ?? []), t]);
  const latitudes = [...rows.values()].map(
    (tiles) => tiles.reduce((sum, t) => sum + getWilaya(t.code!)!.lat, 0) / tiles.length
  );
  for (let i = 1; i < latitudes.length; i++) expect(latitudes[i]).toBeLessThan(latitudes[i - 1]);
});
