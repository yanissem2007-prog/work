import { expect, it } from 'vitest';
import { fmtSalary } from './JobCard';

const plain = (s: string) => s.replace(/[\u2066\u2069]/g, '').replace(/\s/g, ' ');

it('writes salaries in full dinars', () => {
  expect(plain(fmtSalary(35000, 45000))).toBe('35 000 – 45 000 DA');
  expect(plain(fmtSalary(90000))).toBe('90 000+ DA');
  expect(plain(fmtSalary(undefined, 90000))).toBe('Up to 90 000 DA');
  expect(plain(fmtSalary(2000, 3000, 'EUR'))).toBe('2 000 – 3 000 EUR');
  expect(fmtSalary()).toBe('');
});

it('keeps the range left-to-right inside Arabic text', () => {
  expect(fmtSalary(35000, 45000)).toMatch(/^\u2066.*\u2069 DA$/);
});
