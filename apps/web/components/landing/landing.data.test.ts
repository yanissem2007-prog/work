import { expect, it } from 'vitest';
import en from '@/messages/en.json';
import { SCORE_STEPS, scoreFor, TOOLS } from './landing.data';

it('scores like the API does', () => {
  expect(scoreFor(new Set())).toBe(0);
  expect(scoreFor(new Set(['profile', 'cv']))).toBe(43);
  expect(scoreFor(new Set(SCORE_STEPS.map((s) => s.id)))).toBe(94);
});

it('has copy for every id', () => {
  for (const s of SCORE_STEPS) expect(en.landing.score.steps[s.id]).toBeTruthy();
  for (const x of TOOLS) expect(en.landing.tools.items[x.id].t).toBeTruthy();
});
