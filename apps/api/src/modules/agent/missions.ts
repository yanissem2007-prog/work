import type { Mission, MissionId, RecruiterSignals, TalentSignals } from './agent.types';
import { computeReadiness, CV_FRESH_DAYS, SKILLS_TARGET } from './readiness';

/**
 * Mission engine. Each rule says when it applies and what the user's signals
 * would look like once it is done. Impact is then the *simulated* readiness
 * delta — `computeReadiness(after) - computeReadiness(before)` — so the number
 * shown to the user is derived from the same model, never invented.
 */

export const MAX_MISSIONS = 6;
/** Interview score treated as "ready" when simulating practice. */
export const PASS_SCORE = 70;
/** Top-match score worth applying to. */
const APPLY_THRESHOLD = 70;
/** Below this many live applications, the agent pushes the user to apply. */
const MIN_ACTIVE = 3;
/** Urgent missions always outrank non-urgent ones. */
const URGENT_BONUS = 50;
/** A skill present in X% of best-matched roles lifts the top match by ~X/5 points. */
const GAP_TO_MATCH = 0.2;

type Persona = TalentSignals['persona'];

interface TalentRule {
  id: MissionId;
  dimension: Mission['dimension'];
  href: string;
  when: (s: TalentSignals) => boolean;
  /** The signals once the mission is done. Must return a new object. */
  simulate: (s: TalentSignals) => TalentSignals;
  params?: (s: TalentSignals) => Record<string, string | number>;
  variant?: (s: TalentSignals) => string | undefined;
  urgency?: (s: TalentSignals) => number;
  urgent?: (s: TalentSignals) => boolean;
  /** Per-persona weighting; defaults to 1. */
  weight?: Partial<Record<Persona, number>>;
}

const missingProfileFields = (s: TalentSignals): number =>
  [s.profile.hasAvatar, s.profile.hasHeadline, s.profile.hasBio, s.profile.hasLocation, s.profile.hasBackground].filter(
    (filled) => !filled
  ).length;

const TALENT_RULES: readonly TalentRule[] = [
  {
    id: 'prepInterview',
    dimension: 'interview',
    href: '/interview',
    when: (s) => s.pipeline.interview > 0,
    simulate: (s) => ({
      ...s,
      interview: { ...s.interview, lastScore: Math.max(s.interview.lastScore ?? 0, PASS_SCORE) }
    }),
    params: (s) => ({ count: s.pipeline.interview }),
    urgency: () => 3,
    urgent: () => true
  },
  {
    id: 'followUp',
    dimension: 'momentum',
    href: '/jobs/applications',
    when: (s) => s.pipeline.stale > 0,
    simulate: (s) => ({ ...s, pipeline: { ...s.pipeline, stale: 0 } }),
    params: (s) => ({ count: s.pipeline.stale }),
    urgency: () => 2,
    urgent: (s) => s.pipeline.stale >= 2,
    weight: { talent: 1.3 }
  },
  {
    id: 'createCv',
    dimension: 'proof',
    href: '/cv-builder',
    when: (s) => s.cv.count === 0,
    simulate: (s) => ({ ...s, cv: { count: 1, daysSinceEdit: 0 } }),
    weight: { student: 1.5 }
  },
  {
    id: 'refreshCv',
    dimension: 'proof',
    href: '/cv-builder',
    when: (s) => s.cv.count > 0 && (s.cv.daysSinceEdit ?? 0) > CV_FRESH_DAYS,
    simulate: (s) => ({ ...s, cv: { ...s.cv, daysSinceEdit: 0 } }),
    params: (s) => ({ days: s.cv.daysSinceEdit ?? 0 }),
    weight: { student: 1.5 }
  },
  {
    id: 'completeProfile',
    dimension: 'profile',
    href: '/settings',
    when: (s) => missingProfileFields(s) > 0,
    simulate: (s) => ({
      ...s,
      profile: {
        ...s.profile,
        hasAvatar: true,
        hasHeadline: true,
        hasBio: true,
        hasLocation: true,
        hasBackground: true
      }
    }),
    params: (s) => ({ missing: missingProfileFields(s) })
  },
  {
    id: 'addSkills',
    dimension: 'profile',
    href: '/settings',
    when: (s) => s.profile.skillsCount < SKILLS_TARGET,
    simulate: (s) => ({ ...s, profile: { ...s.profile, skillsCount: SKILLS_TARGET } }),
    params: (s) => ({ count: s.profile.skillsCount })
  },
  {
    id: 'verifyEmail',
    dimension: 'profile',
    href: '/settings',
    when: (s) => !s.profile.emailVerified,
    simulate: (s) => ({ ...s, profile: { ...s.profile, emailVerified: true } })
  },
  {
    id: 'learnGap',
    dimension: 'market',
    href: '/ai',
    when: (s) => s.market.gap !== null,
    simulate: (s) => ({
      ...s,
      profile: { ...s.profile, skillsCount: s.profile.skillsCount + 1 },
      market: {
        ...s.market,
        topMatch: Math.min(100, (s.market.topMatch ?? 0) + Math.round((s.market.gap?.share ?? 0) * GAP_TO_MATCH))
      }
    }),
    params: (s) => ({ skill: s.market.gap!.skill, share: s.market.gap!.share }),
    weight: { talent: 1.3 }
  },
  {
    id: 'applyTopMatch',
    dimension: 'momentum',
    href: '/matches',
    when: (s) => (s.market.topMatch ?? 0) >= APPLY_THRESHOLD && s.pipeline.active < MIN_ACTIVE,
    simulate: (s) => ({ ...s, pipeline: { ...s.pipeline, active: s.pipeline.active + 1 } }),
    params: (s) => ({ match: s.market.topMatch ?? 0 }),
    weight: { talent: 1.3 }
  },
  {
    id: 'practiceInterview',
    dimension: 'interview',
    href: '/interview',
    when: (s) => s.pipeline.interview === 0 && (s.interview.lastScore ?? 0) < PASS_SCORE,
    simulate: (s) => ({ ...s, interview: { ...s.interview, lastScore: PASS_SCORE } }),
    params: (s): Record<string, string | number> =>
      s.interview.lastScore === null ? {} : { score: s.interview.lastScore },
    variant: (s) => (s.interview.lastScore === null ? undefined : 'whyScore'),
    weight: { student: 1.2 }
  },
  {
    id: 'startRoadmap',
    dimension: 'proof',
    href: '/roadmap',
    when: (s) => s.roadmap.total === 0,
    // Starting a plan typically means finishing its first of ~5 steps.
    simulate: (s) => ({ ...s, roadmap: { total: 5, done: 1 } }),
    weight: { student: 2 }
  }
];

export function buildTalentMissions(s: TalentSignals): Mission[] {
  const before = computeReadiness(s).score;

  const missions = TALENT_RULES.filter((rule) => rule.when(s)).map((rule): Mission => {
    const impact = computeReadiness(rule.simulate(s)).score - before;
    const urgent = rule.urgent?.(s) ?? false;
    const weight = rule.weight?.[s.persona] ?? 1;
    const variant = rule.variant?.(s);
    return {
      id: rule.id,
      dimension: rule.dimension,
      impact,
      priority: impact * (rule.urgency?.(s) ?? 1) * weight + (urgent ? URGENT_BONUS : 0),
      urgent,
      href: rule.href,
      params: rule.params?.(s) ?? {},
      ...(variant ? { variant } : {})
    };
  });

  return rankAndTrim(missions.filter((m) => m.impact > 0 || m.urgent));
}

export function buildRecruiterMissions(s: RecruiterSignals): Mission[] {
  const hiring = (id: MissionId, href: string, priority: number, extra: Partial<Mission> = {}): Mission => ({
    id,
    dimension: 'hiring',
    impact: 0,
    priority,
    urgent: false,
    href,
    params: {},
    ...extra
  });

  const missions: Mission[] = [
    // The job form now offers inline company creation, so that is where to go.
    ...(s.companyLinked ? [] : [hiring('linkCompany', '/jobs/new', 90)]),
    ...(s.openJobs > 0 ? [] : [hiring('postJob', '/jobs/new', 80)]),
    ...(s.awaitingReview > 0
      ? [
          hiring('reviewApplicants', '/jobs/manage', 70 + Math.min(s.awaitingReview, 20), {
            urgent: s.newApplicants > 0,
            params: { count: s.awaitingReview }
          })
        ]
      : []),
    ...(s.draftJobs > 0 ? [hiring('publishDrafts', '/jobs/manage', 40, { params: { count: s.draftJobs } })] : [])
  ].map((m) => (m.urgent ? { ...m, priority: m.priority + URGENT_BONUS } : m));

  return rankAndTrim(missions);
}

function rankAndTrim(missions: Mission[]): Mission[] {
  return [...missions].sort((a, b) => b.priority - a.priority).slice(0, MAX_MISSIONS);
}
