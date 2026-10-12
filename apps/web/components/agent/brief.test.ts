import { describe, expect, it } from 'vitest';
import type { AgentMission, AgentReadiness } from '@work/types';
import { missionHref, ringStroke, weakestDimension, whyKey } from './brief';

const mission = (over: Partial<AgentMission> = {}): AgentMission => ({
  id: 'createCv',
  dimension: 'proof',
  impact: 14,
  priority: 14,
  urgent: false,
  href: '/cv-builder',
  params: {},
  ...over
});

describe('weakestDimension', () => {
  it('returns the lowest-scoring dimension', () => {
    const r: AgentReadiness = {
      score: 50,
      tier: 'building',
      dimensions: { profile: 80, proof: 60, market: 20, momentum: 40, interview: 30 }
    };
    expect(weakestDimension(r)).toBe('market');
  });

  it('breaks ties by display order', () => {
    const r: AgentReadiness = {
      score: 0,
      tier: 'foundation',
      dimensions: { profile: 0, proof: 0, market: 0, momentum: 0, interview: 0 }
    };
    expect(weakestDimension(r)).toBe('profile');
  });
});

describe('whyKey', () => {
  it('defaults to the why line', () => {
    expect(whyKey(mission())).toBe('missions.createCv.why');
  });

  it('honours a variant', () => {
    expect(whyKey(mission({ id: 'practiceInterview', variant: 'whyScore' }))).toBe(
      'missions.practiceInterview.whyScore'
    );
  });
});

describe('missionHref', () => {
  it('uses the mission route by default', () => {
    expect(missionHref(mission())).toBe('/cv-builder');
  });

  it('opens the agent chat pre-filled when there is a question to ask', () => {
    expect(missionHref(mission({ id: 'learnGap', href: '/ai' }), 'Plan for docker & k8s?')).toBe(
      '/ai?ask=Plan%20for%20docker%20%26%20k8s%3F'
    );
  });
});

describe('ringStroke', () => {
  it('leaves the ring empty at 0 and full at 100', () => {
    const r = 10;
    const c = 2 * Math.PI * r;
    expect(ringStroke(0, r).dashoffset).toBeCloseTo(c);
    expect(ringStroke(100, r).dashoffset).toBeCloseTo(0);
  });

  it('clamps out-of-range scores', () => {
    expect(ringStroke(140, 10).dashoffset).toBeCloseTo(0);
  });
});
