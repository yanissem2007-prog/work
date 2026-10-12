import type { MarketSignals } from './agent.types';

/** A gap must show up in at least this share (%) of best-matched roles to matter. */
export const MIN_GAP_SHARE = 20;
/** Real skill names are short; anything longer is noise or abuse. */
export const MAX_SKILL_LENGTH = 40;

// eslint-disable-next-line no-control-regex -- matching control chars is the point
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

/**
 * Skills are free text written by recruiters, and the gap skill ends up
 * pre-filled into the AI chat. Strip control characters and cap the length so
 * a job post cannot smuggle a long prompt into that box.
 */
export function cleanSkill(raw: string): string {
  return raw.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_SKILL_LENGTH);
}

/**
 * The skill most often missing across the user's best-matched roles, with the
 * share of those roles that ask for it. This is the single most valuable thing
 * to learn next: it is demanded by jobs that already fit the user.
 */
export function mostMissingSkill(results: ReadonlyArray<{ missingSkills: string[] }>): MarketSignals['gap'] {
  if (results.length === 0) return null;

  const counts = new Map<string, number>();
  for (const r of results) {
    for (const skill of new Set(r.missingSkills.map(cleanSkill).filter(Boolean))) {
      counts.set(skill, (counts.get(skill) ?? 0) + 1);
    }
  }

  const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  if (!top) return null;

  const share = Math.round((top[1] / results.length) * 100);
  return share >= MIN_GAP_SHARE ? { skill: top[0], share } : null;
}
