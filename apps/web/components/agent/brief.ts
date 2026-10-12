import type { AgentDimension, AgentMission, AgentReadiness } from '@work/types';

/** Display order of the five readiness dimensions. */
export const DIMENSIONS: readonly AgentDimension[] = ['profile', 'proof', 'market', 'momentum', 'interview'];

/** The dimension holding the user back the most (first one wins a tie). */
export function weakestDimension(r: AgentReadiness): AgentDimension {
  return DIMENSIONS.reduce((weakest, d) => (r.dimensions[d] < r.dimensions[weakest] ? d : weakest), DIMENSIONS[0]);
}

/** i18n key for the "why" line — missions can opt into an alternate copy. */
export function whyKey(m: AgentMission): string {
  return `missions.${m.id}.${m.variant ?? 'why'}`;
}

/**
 * Where a mission leads. Missions with a ready-made question for the agent
 * open the AI chat pre-filled with it instead of their default page.
 */
export function missionHref(m: AgentMission, askText?: string): string {
  return askText ? `/ai?ask=${encodeURIComponent(askText)}` : m.href;
}

/** SVG stroke values that fill a circle of radius `r` to `score`%. */
export function ringStroke(score: number, r: number): { dasharray: number; dashoffset: number } {
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  return { dasharray: circumference, dashoffset: circumference * (1 - clamped / 100) };
}
