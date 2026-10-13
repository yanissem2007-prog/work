import { describe, expect, it } from 'vitest';
import { computeReadiness, momentumScore, profileScore, proofScore, tierFor } from './readiness';
import { blankTalent } from './agent.fixtures';

describe('profileScore', () => {
  it('is 0 for an empty profile', () => {
    expect(profileScore(blankTalent().profile)).toBe(0);
  });

  it('reaches 100 for a complete profile with 8+ skills', () => {
    const full = {
      hasAvatar: true,
      hasHeadline: true,
      hasBio: true,
      hasLocation: true,
      skillsCount: 12,
      hasBackground: true,
      emailVerified: true
    };
    expect(profileScore(full)).toBe(100);
  });

  it('credits skills proportionally up to the target', () => {
    const half = { ...blankTalent().profile, skillsCount: 4 };
    expect(profileScore(half)).toBe(13); // 4/8 of 25 points, rounded
  });
});

describe('proofScore', () => {
  it('rewards a fresh CV more than a stale one', () => {
    const fresh = proofScore({ count: 1, daysSinceEdit: 3 }, { total: 0, done: 0 });
    const stale = proofScore({ count: 1, daysSinceEdit: 200 }, { total: 0, done: 0 });
    expect(fresh).toBe(70);
    expect(stale).toBe(50);
  });

  it('adds roadmap progress', () => {
    expect(proofScore({ count: 0, daysSinceEdit: null }, { total: 10, done: 5 })).toBe(15);
  });
});

describe('momentumScore', () => {
  it('penalises idle applications', () => {
    const active = momentumScore({ active: 5, interview: 0, offer: 0, stale: 0 });
    const idle = momentumScore({ active: 5, interview: 0, offer: 0, stale: 2 });
    expect(idle).toBe(active - 20);
  });

  it('never goes below zero', () => {
    expect(momentumScore({ active: 0, interview: 0, offer: 0, stale: 3 })).toBe(0);
  });
});

describe('tierFor', () => {
  it.each([
    [0, 'foundation'],
    [39, 'foundation'],
    [40, 'building'],
    [70, 'ready'],
    [85, 'standout']
  ])('maps %i to %s', (score, tier) => {
    expect(tierFor(score)).toBe(tier);
  });
});

describe('computeReadiness', () => {
  it('scores a blank user at 0 in the foundation tier', () => {
    const r = computeReadiness(blankTalent());
    expect(r.score).toBe(0);
    expect(r.tier).toBe('foundation');
  });

  it('weights the four dimensions into one score', () => {
    const s = blankTalent();
    const r = computeReadiness({ ...s, market: { ...s.market, topMatch: 80 } });
    expect(r.dimensions.market).toBe(80);
    expect(r.score).toBe(24); // market weighs 30%
  });

  it('does not mutate its input', () => {
    const s = blankTalent();
    const snapshot = JSON.stringify(s);
    computeReadiness(s);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});
