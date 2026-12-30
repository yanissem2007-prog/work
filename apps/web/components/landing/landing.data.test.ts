import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import { WILAYAS } from '@/lib/wilayas';
import { jobsIn, SAMPLE_JOBS, SCORE_STEPS, scoreFor, TOOLS } from './landing.data';

describe('sample jobs', () => {
  it('sit in real wilayas and quote salaries as "min – max" in dinars', () => {
    for (const job of SAMPLE_JOBS) {
      if (job.wilaya) expect(WILAYAS[job.wilaya]).toBeDefined();
      const [min, max] = job.salary.split('–').map((s) => Number(s.replace(/\s/g, '')));
      expect(min).toBeLessThan(max);
    }
  });

  it('list local roles before remote ones, and never leave a wilaya empty', () => {
    expect(jobsIn('16').map((j) => j.id)).toEqual(['fullstack', 'data', 'design']);
    expect(jobsIn('05').map((j) => j.id)).toEqual(['design']);
  });
});

describe('score demo', () => {
  it('adds up like the API does', () => {
    expect(scoreFor(new Set())).toBe(0);
    expect(scoreFor(new Set(['profile', 'cv']))).toBe(43);
    expect(scoreFor(new Set(SCORE_STEPS.map((s) => s.id)))).toBe(94);
  });
});

it('has copy for every id', () => {
  for (const j of SAMPLE_JOBS) expect(en.landing.results.items[j.id]).toBeTruthy();
  for (const s of SCORE_STEPS) expect(en.landing.score.steps[s.id]).toBeTruthy();
  for (const x of TOOLS) expect(en.landing.tools.items[x.id].t).toBeTruthy();
});
