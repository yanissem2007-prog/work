import type {
  Dimension,
  MarketSignals,
  PipelineSignals,
  ProfileSignals,
  Readiness,
  TalentSignals,
  Tier
} from './agent.types';

/**
 * Career readiness: one score (0–100) built from five dimensions.
 * Pure functions only — the same model is reused by the mission engine to
 * simulate "what if you did X", so every impact figure is computed, not guessed.
 */

const WEIGHTS: Readonly<Record<Dimension, number>> = {
  profile: 0.2,
  proof: 0.2,
  market: 0.25,
  momentum: 0.2,
  interview: 0.15
};

/** Points per profile element; they sum to 100. */
export const PROFILE_POINTS = {
  avatar: 10,
  headline: 15,
  bio: 10,
  location: 10,
  skills: 25,
  background: 20,
  verified: 10
} as const;

/** Skill count at which the skills share of the profile is maxed out. */
export const SKILLS_TARGET = 8;
/** A CV edited within this window counts as fresh. */
export const CV_FRESH_DAYS = 60;
/** Number of live applications that maxes out the volume part of momentum. */
const ACTIVE_TARGET = 5;
/** Momentum lost per idle application (capped at three). */
const STALE_PENALTY = 10;

const clamp = (n: number): number => Math.max(0, Math.min(100, Math.round(n)));

export function profileScore(p: ProfileSignals): number {
  return clamp(
    (p.hasAvatar ? PROFILE_POINTS.avatar : 0) +
      (p.hasHeadline ? PROFILE_POINTS.headline : 0) +
      (p.hasBio ? PROFILE_POINTS.bio : 0) +
      (p.hasLocation ? PROFILE_POINTS.location : 0) +
      (Math.min(p.skillsCount, SKILLS_TARGET) / SKILLS_TARGET) * PROFILE_POINTS.skills +
      (p.hasBackground ? PROFILE_POINTS.background : 0) +
      (p.emailVerified ? PROFILE_POINTS.verified : 0)
  );
}

export function proofScore(cv: TalentSignals['cv'], roadmap: TalentSignals['roadmap']): number {
  const hasCv = cv.count > 0 ? 50 : 0;
  const isFresh = cv.count > 0 && cv.daysSinceEdit !== null && cv.daysSinceEdit <= CV_FRESH_DAYS ? 20 : 0;
  const learning = roadmap.total > 0 ? (roadmap.done / roadmap.total) * 30 : 0;
  return clamp(hasCv + isFresh + learning);
}

export function marketScore(m: MarketSignals): number {
  return clamp(m.topMatch ?? 0);
}

export function momentumScore(p: PipelineSignals): number {
  const volume = (Math.min(p.active, ACTIVE_TARGET) / ACTIVE_TARGET) * 60;
  const stage = (p.interview > 0 ? 25 : 0) + (p.offer > 0 ? 15 : 0);
  const decay = Math.min(p.stale, 3) * STALE_PENALTY;
  return clamp(volume + stage - decay);
}

export function interviewScore(i: TalentSignals['interview']): number {
  return clamp(i.lastScore ?? 0);
}

export function tierFor(score: number): Tier {
  if (score >= 85) return 'standout';
  if (score >= 70) return 'ready';
  if (score >= 40) return 'building';
  return 'foundation';
}

export function computeReadiness(s: TalentSignals): Readiness {
  const dimensions: Record<Dimension, number> = {
    profile: profileScore(s.profile),
    proof: proofScore(s.cv, s.roadmap),
    market: marketScore(s.market),
    momentum: momentumScore(s.pipeline),
    interview: interviewScore(s.interview)
  };
  const weighted = (Object.keys(WEIGHTS) as Dimension[]).reduce((sum, d) => sum + dimensions[d] * WEIGHTS[d], 0);
  const score = clamp(weighted);
  return { score, tier: tierFor(score), dimensions };
}
