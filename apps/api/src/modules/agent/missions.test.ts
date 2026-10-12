import { describe, expect, it } from 'vitest';
import { buildRecruiterMissions, buildTalentMissions, MAX_MISSIONS } from './missions';
import { computeReadiness } from './readiness';
import { blankRecruiter, blankTalent } from './agent.fixtures';
import type { Mission, TalentSignals } from './agent.types';

const ids = (ms: Mission[]) => ms.map((m) => m.id);
const find = (ms: Mission[], id: Mission['id']) => ms.find((m) => m.id === id);

const readyTalent = (): TalentSignals => ({
  persona: 'talent',
  profile: {
    hasAvatar: true,
    hasHeadline: true,
    hasBio: true,
    hasLocation: true,
    skillsCount: 10,
    hasBackground: true,
    emailVerified: true
  },
  cv: { count: 1, daysSinceEdit: 5 },
  market: { topMatch: 90, strongMatches: 12, gap: null },
  pipeline: { active: 5, interview: 0, offer: 0, stale: 0 },
  interview: { completed: 3, lastScore: 85 },
  roadmap: { total: 5, done: 5 }
});

describe('buildTalentMissions', () => {
  it('gives a blank user the foundational moves, best first', () => {
    const ms = buildTalentMissions(blankTalent());
    expect(ids(ms)).toEqual(expect.arrayContaining(['createCv', 'completeProfile', 'addSkills', 'verifyEmail']));
    expect(ms.length).toBeLessThanOrEqual(MAX_MISSIONS);
    const priorities = ms.map((m) => m.priority);
    expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
  });

  it('reports impact as the exact readiness delta of the simulated outcome', () => {
    const s = blankTalent();
    const createCv = find(buildTalentMissions(s), 'createCv');
    const after = computeReadiness({ ...s, cv: { count: 1, daysSinceEdit: 0 } }).score;
    expect(createCv?.impact).toBe(after - computeReadiness(s).score);
    expect(createCv?.impact).toBeGreaterThan(0);
  });

  it('puts interview preparation first when an interview is booked', () => {
    const s = readyTalent();
    const ms = buildTalentMissions({
      ...s,
      pipeline: { ...s.pipeline, interview: 1 },
      interview: { completed: 0, lastScore: null }
    });
    expect(ms[0].id).toBe('prepInterview');
    expect(ms[0].urgent).toBe(true);
  });

  it('flags idle applications as urgent once two or more stall', () => {
    const s = readyTalent();
    const followUp = find(buildTalentMissions({ ...s, pipeline: { ...s.pipeline, stale: 2 } }), 'followUp');
    expect(followUp?.urgent).toBe(true);
    expect(followUp?.params.count).toBe(2);
  });

  it('surfaces the market skill gap with its share', () => {
    const s = readyTalent();
    const learn = find(
      buildTalentMissions({ ...s, market: { ...s.market, gap: { skill: 'docker', share: 45 } } }),
      'learnGap'
    );
    expect(learn?.params).toEqual({ skill: 'docker', share: 45 });
  });

  it('weights proof work higher for students than for experienced talent', () => {
    const s = blankTalent();
    const student = find(buildTalentMissions({ ...s, persona: 'student' }), 'createCv');
    const talent = find(buildTalentMissions(s), 'createCv');
    expect(student!.priority).toBeGreaterThan(talent!.priority);
  });

  it('uses the score variant once an interview has been practised', () => {
    const practice = find(
      buildTalentMissions({ ...blankTalent(), interview: { completed: 1, lastScore: 40 } }),
      'practiceInterview'
    );
    expect(practice?.variant).toBe('whyScore');
    expect(practice?.params.score).toBe(40);
  });

  it('returns nothing when there is nothing worth doing', () => {
    expect(buildTalentMissions(readyTalent())).toEqual([]);
  });

  it('does not mutate its input', () => {
    const s = blankTalent();
    const snapshot = JSON.stringify(s);
    buildTalentMissions(s);
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('buildRecruiterMissions', () => {
  it('asks a new recruiter to link a company, then post a role', () => {
    expect(ids(buildRecruiterMissions(blankRecruiter())).slice(0, 2)).toEqual(['linkCompany', 'postJob']);
  });

  it('puts fresh applicants to review at the top', () => {
    const ms = buildRecruiterMissions({
      ...blankRecruiter(),
      companyLinked: true,
      openJobs: 2,
      awaitingReview: 7,
      newApplicants: 3
    });
    expect(ms[0].id).toBe('reviewApplicants');
    expect(ms[0].urgent).toBe(true);
    expect(ms[0].params.count).toBe(7);
  });
});
