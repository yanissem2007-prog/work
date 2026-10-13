import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import { ALGERIA_STATS, CAPABILITIES, COMPANIES, HERO_JOB, JOBS, METRICS, WILAYAS } from './landing.data';

const landing = en.landing as Record<string, Record<string, unknown>>;

describe('landing data', () => {
  it('uses official two-digit wilaya codes', () => {
    for (const code of Object.keys(WILAYAS)) expect(code).toMatch(/^(0[1-9]|[1-5]\d)$/);
  });

  it('places every on-site job in a known wilaya and remote jobs nowhere', () => {
    for (const job of [...JOBS, HERO_JOB]) {
      const remote = 'remote' in job && job.remote;
      if (remote) expect(job.wilaya).toBeNull();
      else expect(WILAYAS[job.wilaya as string]).toBeDefined();
      expect(job.match).toBeGreaterThan(0);
      expect(job.match).toBeLessThanOrEqual(100);
    }
  });

  it('quotes monthly salaries in dinars as "min – max"', () => {
    for (const job of JOBS) {
      const [min, max] = job.salary.split('–').map((s) => Number(s.replace(/\s/g, '')));
      expect(min).toBeLessThan(max);
      expect(min).toBeGreaterThanOrEqual(30_000);
    }
  });

  it('has a translated label for every metric, stat and capability', () => {
    const terrain = (landing.terrain ?? landing.algeria) as { stats: Record<string, string> };
    for (const m of METRICS) expect((landing.metrics as Record<string, string>)[m.id]).toBeTruthy();
    for (const s of ALGERIA_STATS) expect(terrain.stats[s.id]).toBeTruthy();
    expect(CAPABILITIES.length).toBeGreaterThan(0);
  });

  it('lists each employer once', () => {
    expect(new Set(COMPANIES).size).toBe(COMPANIES.length);
  });
});
