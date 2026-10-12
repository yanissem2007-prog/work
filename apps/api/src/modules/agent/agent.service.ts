import { UserModel } from '../auth/auth.model';
import { ProfileModel } from '../users/profile.model';
import { CvModel } from '../cv/cv.model';
import { ApplicationModel, JobModel } from '../jobs/jobs.model';
import { CompanyModel } from '../jobs/company.model';
import { InterviewModel } from '../interview/interview.model';
import { RoadmapModel } from '../roadmap/roadmap.model';
import { matchService } from '../match/match.service';
import { HttpError } from '../../middleware/error';
import { computeReadiness } from './readiness';
import { buildRecruiterMissions, buildTalentMissions } from './missions';
import { mostMissingSkill } from './market';
import type { AgentBrief, MarketSignals, Persona, RecruiterSignals, TalentSignals } from './agent.types';

const DAY_MS = 86_400_000;
/** An application with no movement for this long needs a follow-up. */
export const STALE_DAYS = 10;
const NEW_APPLICANT_DAYS = 7;
const STRONG_MATCH = 70;
/** Open roles scored to read the market — enough signal, still a single query. */
const MARKET_POOL = 80;
/** Best-matched roles inspected for the skill gap. */
const GAP_SAMPLE = 20;
const LIVE_STATUSES = ['submitted', 'reviewing', 'interview', 'offer'];

export function personaFor(role: string): Persona {
  if (role === 'student') return 'student';
  if (role === 'recruiter' || role === 'company') return 'recruiter';
  return 'talent';
}

const daysSince = (d?: Date | string | null): number | null =>
  d ? Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / DAY_MS)) : null;

/** Score the open market against the user — deterministic, no LLM call. */
async function gatherMarket(userId: string): Promise<MarketSignals> {
  const ctx = await matchService.buildContextForUser(userId);
  const skills = [...ctx.skills];
  const byRecent = { createdAt: -1 } as const;
  // Only the fields the scorer reads — descriptions are large and unused here.
  const scoredFields = 'skills experienceLevel remote location createdAt';

  // ctx.skills is already lowercased, so query the normalised copy.
  let pool = await JobModel.find(skills.length ? { status: 'open', skillsNorm: { $in: skills } } : { status: 'open' })
    .select(scoredFields)
    .sort(byRecent)
    .limit(MARKET_POOL)
    .lean();
  if (pool.length < 10) {
    pool = await JobModel.find({ status: 'open' }).select(scoredFields).sort(byRecent).limit(MARKET_POOL).lean();
  }
  if (pool.length === 0) return { topMatch: null, strongMatches: 0, gap: null };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- lean() docs feed the existing scorer
  const scored = pool.map((job) => matchService.score(ctx, job as any)).sort((a, b) => b.match - a.match);
  return {
    topMatch: scored[0].match,
    strongMatches: scored.filter((r) => r.match >= STRONG_MATCH).length,
    gap: mostMissingSkill(scored.slice(0, GAP_SAMPLE))
  };
}

async function gatherTalent(userId: string, persona: 'student' | 'talent'): Promise<TalentSignals> {
  const [user, profile, cvCount, lastCv, apps, lastInterview, interviewsDone, roadmap, market] = await Promise.all([
    UserModel.findById(userId).select('avatar headline bio location skills emailVerified').lean(),
    ProfileModel.findOne({ userId }).select('experience education').lean(),
    CvModel.countDocuments({ userId }),
    CvModel.findOne({ userId }).sort({ lastEditedAt: -1 }).select('lastEditedAt').lean(),
    ApplicationModel.find({ userId, status: { $in: LIVE_STATUSES } })
      .select('status updatedAt')
      .lean(),
    InterviewModel.findOne({ userId, status: 'completed' }).sort({ completedAt: -1 }).select('report').lean(),
    InterviewModel.countDocuments({ userId, status: 'completed' }),
    RoadmapModel.findOne({ userId }).sort({ createdAt: -1 }).select('progress').lean(),
    gatherMarket(userId)
  ]);
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found');

  const staleBefore = Date.now() - STALE_DAYS * DAY_MS;
  const isStale = (a: { status: string; updatedAt?: Date }) =>
    (a.status === 'submitted' || a.status === 'reviewing') &&
    a.updatedAt !== undefined &&
    new Date(a.updatedAt).getTime() < staleBefore;

  return {
    persona,
    profile: {
      hasAvatar: Boolean(user.avatar),
      hasHeadline: Boolean(user.headline),
      hasBio: Boolean(user.bio),
      hasLocation: Boolean(user.location),
      skillsCount: user.skills?.length ?? 0,
      hasBackground: Boolean(profile?.experience?.length || profile?.education?.length),
      emailVerified: Boolean(user.emailVerified)
    },
    cv: { count: cvCount, daysSinceEdit: daysSince(lastCv?.lastEditedAt) },
    market,
    pipeline: {
      active: apps.length,
      interview: apps.filter((a) => a.status === 'interview').length,
      offer: apps.filter((a) => a.status === 'offer').length,
      stale: apps.filter(isStale).length
    },
    interview: { completed: interviewsDone, lastScore: lastInterview?.report?.score ?? null },
    roadmap: { total: roadmap?.progress?.stepsTotal ?? 0, done: roadmap?.progress?.stepsDone ?? 0 }
  };
}

async function gatherRecruiter(userId: string): Promise<RecruiterSignals> {
  // A company *name* is collected at signup, but posting a job needs a real
  // Company record — without one the job form has nothing to attach to.
  const [user, companies] = await Promise.all([
    UserModel.exists({ _id: userId }),
    CompanyModel.find({ $or: [{ ownerId: userId }, { members: userId }] })
      .select('_id')
      .lean()
  ]);
  if (!user) throw new HttpError(404, 'NOT_FOUND', 'User not found');

  // Hiring is a team sport: count every job of the user's companies, not only
  // the ones they posted. Jobs and applications both carry companyId (indexed),
  // so every figure is a bounded count instead of loading documents.
  const companyIds = companies.map((c) => c._id);
  const scope = companyIds.length ? { companyId: { $in: companyIds } } : { recruiterId: userId };
  const appScope = companyIds.length
    ? { companyId: { $in: companyIds } }
    : { jobId: { $in: await JobModel.find({ recruiterId: userId }).distinct('_id') } };
  const since = new Date(Date.now() - NEW_APPLICANT_DAYS * DAY_MS);

  const [openJobs, draftJobs, awaitingReview, newApplicants, interviewing] = await Promise.all([
    JobModel.countDocuments({ ...scope, status: 'open' }),
    JobModel.countDocuments({ ...scope, status: 'draft' }),
    ApplicationModel.countDocuments({ ...appScope, status: 'submitted' }),
    ApplicationModel.countDocuments({ ...appScope, createdAt: { $gte: since } }),
    ApplicationModel.countDocuments({ ...appScope, status: 'interview' })
  ]);

  return {
    persona: 'recruiter',
    companyLinked: companyIds.length > 0,
    openJobs,
    draftJobs,
    awaitingReview,
    newApplicants,
    interviewing
  };
}

export const agentService = {
  async buildBrief(userId: string, role: string): Promise<AgentBrief> {
    const persona = personaFor(role);
    const generatedAt = new Date().toISOString();

    if (persona === 'recruiter') {
      const signals = await gatherRecruiter(userId);
      const { persona: _persona, ...hiring } = signals;
      return {
        persona,
        readiness: null,
        missions: buildRecruiterMissions(signals),
        market: null,
        pipeline: null,
        hiring,
        generatedAt
      };
    }

    const signals = await gatherTalent(userId, persona);
    return {
      persona,
      readiness: computeReadiness(signals),
      missions: buildTalentMissions(signals),
      market: signals.market,
      pipeline: signals.pipeline,
      hiring: null,
      generatedAt
    };
  }
};
