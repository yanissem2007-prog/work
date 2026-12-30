export const DEFAULT_WILAYA = '16';
export const JOBS_SHOWN = 4;

/**
 * Points each step adds to the readiness score. Same weights as the API
 * (apps/api/src/modules/agent/readiness.ts): profile 25, proof 25, market 30,
 * momentum 20. The market step stands for a best match of 90%.
 */
export const SCORE_STEPS = [
  { id: 'profile', points: 25 },
  { id: 'cv', points: 17.5 },
  { id: 'roadmap', points: 7.5 },
  { id: 'match', points: 27 },
  { id: 'apply', points: 12 },
  { id: 'interview', points: 5 }
] as const;

export type ScoreStepId = (typeof SCORE_STEPS)[number]['id'];

export const scoreFor = (done: ReadonlySet<ScoreStepId>): number =>
  Math.round(SCORE_STEPS.reduce((sum, s) => sum + (done.has(s.id) ? s.points : 0), 0));

export const TOOLS = [
  { id: 'jobs', href: '/jobs' },
  { id: 'cv', href: '/cv-builder' },
  { id: 'coach', href: '/coach' },
  { id: 'communities', href: '/communities' }
] as const;
