import { describe, expect, it } from 'vitest';
import { WILAYA_CODES, wilayaFromLocation, wilayaName } from './wilayas';

describe('wilayas', () => {
  it('lists the codes in plate order', () => {
    expect(WILAYA_CODES).toHaveLength(58);
    expect(WILAYA_CODES[0]).toBe('01');
    expect(WILAYA_CODES[15]).toBe('16');
  });

  it('names a wilaya in the reader’s script', () => {
    expect(wilayaName('31', 'fr')).toBe('Oran');
    expect(wilayaName('31', 'ar')).toBe('وهران');
  });

  it.each([
    ['Alger', '16'],
    ['Algiers, Algeria', '16'],
    ['Hassi Messaoud', '30'],
    ['Béjaïa · Hybride', '06'],
    ['bejaia', '06'],
    ["M'Sila", '28'],
    ['وهران', '31']
  ])('reads %s as %s', (location, code) => {
    expect(wilayaFromLocation(location)).toBe(code);
  });

  it('does not guess', () => {
    expect(wilayaFromLocation('Algérie')).toBeNull();
    expect(wilayaFromLocation('Paris')).toBeNull();
    expect(wilayaFromLocation(undefined)).toBeNull();
  });
});
