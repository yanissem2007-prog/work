/**
 * Algeria as a tile map: one equal tile per wilaya, placed as close to its
 * real position as a grid allows. A true map would hide the crowded north
 * under the Sahara; here every wilaya is as easy to tap as any other.
 * '··' is open desert, drawn to complete the outline.
 */
const ROWS = [
  '46 31 27 02 42 16 35 15 06 18 21 23 36',
  '13 22 29 48 44 09 10 34 19 43 25 24 41',
  '.. 45 20 14 38 26 17 28 05 40 04 12 ..',
  '.. .. ·· ·· 32 03 51 07 57 39 ·· .. ..',
  '.. ·· 08 ·· ·· 47 30 55 ·· ·· ·· .. ..',
  '37 ·· ·· 52 49 58 ·· ·· ·· ·· ·· .. ..',
  '.. .. ·· ·· 01 53 ·· ·· ·· 33 ·· .. ..',
  '.. .. .. .. ·· 50 ·· 11 ·· 56 .. .. ..',
  '.. .. .. .. .. .. ·· 54 ·· .. .. .. ..'
];

export interface Tile {
  row: number;
  col: number;
  /** null for desert. */
  code: string | null;
}

export const COLUMNS = 13;

export const TILES: Tile[] = ROWS.flatMap((line, r) =>
  line.split(' ').flatMap((cell, c) => {
    if (cell === '..') return [];
    return [{ row: r + 1, col: c + 1, code: cell === '··' ? null : cell }];
  })
);
