import { describe, expect, it } from 'vitest';
import { WILAYAS, distanceKm, formatPlate, nearest, wilayaFromLocation, wilayaName, wilayasWithin } from './wilayas';

describe('wilayas', () => {
  it('names a wilaya in the reader’s script', () => {
    expect(WILAYAS).toHaveLength(58);
    expect(wilayaName('31', 'fr')).toBe('Oran');
    expect(wilayaName('31', 'ar')).toBe('وهران');
    expect(wilayaName('99')).toBe('');
  });

  it.each([
    ['Alger', '16'],
    ['Algiers, Algeria', '16'],
    ['Hassi Messaoud', '30'],
    ['Béjaïa · Hybride', '06'],
    ['bejaia', '06'],
    ["M'Sila", '28'],
    ['وهران', '31']
  ])('reads %s as %s', (location, code) => expect(wilayaFromLocation(location)).toBe(code));

  it('does not guess', () => {
    for (const place of ['Algérie', 'Paris', '', undefined]) expect(wilayaFromLocation(place)).toBeNull();
  });

  it('measures distances and finds neighbours', () => {
    expect(distanceKm('16', '31')).toBe(351);
    expect(distanceKm('31', '31')).toBe(0);
    expect(distanceKm('31', 'xx')).toBeNull();
    expect(wilayasWithin('31', 0)).toEqual(['31']);
    expect(wilayasWithin('16', 60)).toEqual(expect.arrayContaining(['16', '09', '35']));
    expect(nearest('05', ['16', '19', '05', '11'], 2).map((n) => n.code)).toEqual(['19', '16']);
  });

  it('writes a plate as painted', () => {
    expect(formatPlate({ serial: 42, series: '126', wilaya: '31' })).toBe('00042 126 31');
  });
});
