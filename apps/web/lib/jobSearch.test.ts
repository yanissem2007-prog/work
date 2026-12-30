import { expect, it } from 'vitest';
import { countActive, filtersFromUrl, filtersToParams, NO_FILTERS } from './jobSearch';

it('survives a round trip through the address bar', () => {
  const filters = {
    ...NO_FILTERS,
    q: 'dev',
    type: ['internship' as const, 'contract' as const],
    remote: true,
    skills: ['React', 'C#'],
    salaryMin: 90000,
    wilaya: '31',
    radius: 100,
    sort: 'salary' as const
  };
  expect(filtersFromUrl(new URLSearchParams(filtersToParams(filters)))).toEqual(filters);
  expect(countActive(filters)).toBe(6);
});

it('leaves defaults out and ignores nonsense', () => {
  expect(filtersToParams(NO_FILTERS)).toEqual({});
  expect(filtersToParams({ ...NO_FILTERS, radius: 100 })).toEqual({});
  expect(filtersFromUrl(new URLSearchParams('wilaya=99&salaryMin=abc&radius=-5&sort=x'))).toEqual(NO_FILTERS);
});
