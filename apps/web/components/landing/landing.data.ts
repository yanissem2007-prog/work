import type { WilayaCode } from '@/lib/wilayas';

/**
 * Locale-independent landing data. Everything readers see translated lives in
 * `messages/<locale>.json`, keyed by the `id` fields below.
 *
 * The jobs are examples and are labelled as such on the page. Salaries are
 * monthly gross in dinars.
 */
export interface SampleJob {
  id: 'fullstack' | 'data' | 'design' | 'devops' | 'mobile';
  company: string;
  /** null for remote roles, which show up in every wilaya. */
  wilaya: WilayaCode | null;
  salary: string;
}

export const SAMPLE_JOBS: SampleJob[] = [
  { id: 'fullstack', company: 'Yassir', wilaya: '16', salary: '130 000 – 190 000' },
  { id: 'data', company: 'Djezzy', wilaya: '16', salary: '120 000 – 170 000' },
  { id: 'devops', company: 'Sonatrach', wilaya: '30', salary: '180 000 – 260 000' },
  { id: 'mobile', company: 'Ooredoo Algérie', wilaya: '31', salary: '110 000 – 160 000' },
  { id: 'design', company: 'Temtem One', wilaya: null, salary: '90 000 – 140 000' }
];

export const DEFAULT_WILAYA: WilayaCode = '16';

/** Roles based in the wilaya first, then the remote ones. */
export function jobsIn(code: WilayaCode): SampleJob[] {
  return [...SAMPLE_JOBS.filter((j) => j.wilaya === code), ...SAMPLE_JOBS.filter((j) => j.wilaya === null)];
}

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
