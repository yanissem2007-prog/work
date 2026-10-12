import type { RecruiterSignals, TalentSignals } from './agent.types';

/** A brand-new talent with nothing filled in. Tests override from here. */
export const blankTalent = (): TalentSignals => ({
  persona: 'talent',
  profile: {
    hasAvatar: false,
    hasHeadline: false,
    hasBio: false,
    hasLocation: false,
    skillsCount: 0,
    hasBackground: false,
    emailVerified: false
  },
  cv: { count: 0, daysSinceEdit: null },
  market: { topMatch: null, strongMatches: 0, gap: null },
  pipeline: { active: 0, interview: 0, offer: 0, stale: 0 },
  interview: { completed: 0, lastScore: null },
  roadmap: { total: 0, done: 0 }
});

/** A recruiter who has set up nothing yet. */
export const blankRecruiter = (): RecruiterSignals => ({
  persona: 'recruiter',
  companyLinked: false,
  openJobs: 0,
  draftJobs: 0,
  awaitingReview: 0,
  newApplicants: 0,
  interviewing: 0
});
