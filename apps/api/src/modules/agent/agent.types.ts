/**
 * The career agent turns raw platform data into a brief:
 *   - readiness: how ready the user is, scored on five dimensions;
 *   - missions:  the few concrete moves that would raise that score most.
 *
 * The API only sends ids and numeric params. All copy lives in the web i18n
 * files, so the brief reads natively in every locale (Arabic included).
 *
 * Mirrors packages/types/src/agent.ts — the API cannot import it directly
 * because its tsconfig `rootDir` is `src`.
 */

export type Persona = 'student' | 'talent' | 'recruiter';

export type Dimension = 'profile' | 'proof' | 'market' | 'momentum' | 'interview';

export type Tier = 'foundation' | 'building' | 'ready' | 'standout';

export interface ProfileSignals {
  hasAvatar: boolean;
  hasHeadline: boolean;
  hasBio: boolean;
  hasLocation: boolean;
  skillsCount: number;
  /** At least one experience or education entry. */
  hasBackground: boolean;
  emailVerified: boolean;
}

export interface MarketSignals {
  /** Best match score across open roles, 0–100. */
  topMatch: number | null;
  /** Open roles scoring 70+. */
  strongMatches: number;
  /** The skill most often missing from the user's best-matched roles. */
  gap: { skill: string; share: number } | null;
}

export interface PipelineSignals {
  active: number;
  interview: number;
  offer: number;
  /** Submitted/reviewing applications with no movement for STALE_DAYS. */
  stale: number;
}

export interface TalentSignals {
  persona: 'student' | 'talent';
  profile: ProfileSignals;
  cv: { count: number; daysSinceEdit: number | null };
  market: MarketSignals;
  pipeline: PipelineSignals;
  interview: { completed: number; lastScore: number | null };
  roadmap: { total: number; done: number };
}

export interface HiringSignals {
  companyLinked: boolean;
  openJobs: number;
  draftJobs: number;
  awaitingReview: number;
  newApplicants: number;
  interviewing: number;
}

export interface RecruiterSignals extends HiringSignals {
  persona: 'recruiter';
}

export interface Readiness {
  score: number;
  tier: Tier;
  dimensions: Record<Dimension, number>;
}

export type MissionId =
  | 'verifyEmail'
  | 'completeProfile'
  | 'addSkills'
  | 'createCv'
  | 'refreshCv'
  | 'learnGap'
  | 'applyTopMatch'
  | 'followUp'
  | 'prepInterview'
  | 'practiceInterview'
  | 'startRoadmap'
  | 'linkCompany'
  | 'postJob'
  | 'reviewApplicants'
  | 'publishDrafts';

export interface Mission {
  id: MissionId;
  dimension: Dimension | 'hiring';
  /** Readiness points gained if completed (simulated, not guessed). 0 for hiring. */
  impact: number;
  /** Ranking key: impact × urgency × persona weight. */
  priority: number;
  urgent: boolean;
  href: string;
  params: Record<string, string | number>;
  /** Selects an alternate copy key on the client (e.g. `whyScore`). */
  variant?: string;
}

export interface AgentBrief {
  persona: Persona;
  readiness: Readiness | null;
  missions: Mission[];
  market: MarketSignals | null;
  pipeline: PipelineSignals | null;
  hiring: HiringSignals | null;
  generatedAt: string;
}
