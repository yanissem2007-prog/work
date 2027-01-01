import { Router, type Request } from 'express';
import { z } from 'zod';
import { authRequired } from '../../middleware/auth';
import { HttpError } from '../../middleware/error';
import { requirePermission } from '../../middleware/rbac';
import { asyncHandler } from '../../utils/asyncHandler';
import { created, ok } from '../../utils/response';
import { UserModel } from '../auth/auth.model';
import { notify } from '../notifications/notify.service';
import { CompanyModel } from './company.model';
import { ApplicationModel, JobModel } from './jobs.model';
import { teamOf } from './team';
import { VerificationModel } from './verification.model';

export const MAX_TEAM = 20;

/** What happens behind a company's page. Mounted at /companies. */
export const companyTeamRouter = Router();

/* ─── Verification: moderators ─── */
const moderators = [authRequired, requirePermission('post.moderate')];

companyTeamRouter.get(
  '/verifications',
  ...moderators,
  asyncHandler(async (_req, res) => {
    const requests = await VerificationModel.find({ status: 'pending' })
      .sort({ createdAt: 1 })
      .limit(100)
      .populate('companyId', 'name slug website location')
      .lean();
    return ok(
      res,
      requests.map(({ companyId, ...r }) => ({ ...r, company: companyId }))
    );
  })
);

const DecisionDto = z
  .object({ approve: z.boolean(), reason: z.string().trim().max(500).optional() })
  .refine((d) => d.approve || d.reason, { path: ['reason'], message: 'Say why, so that they can fix it' });

companyTeamRouter.patch(
  '/verifications/:id',
  ...moderators,
  asyncHandler(async (req, res) => {
    const { approve, reason } = DecisionDto.parse(req.body);
    const pending = await VerificationModel.findOne({ _id: req.params.id, status: 'pending' }).lean();
    const company = pending && (await CompanyModel.findById(pending.companyId));
    if (!pending || !company) throw new HttpError(404, 'NOT_FOUND', 'Request');
    if (teamOf(company).includes(req.user!.sub)) throw new HttpError(403, 'FORBIDDEN', 'This is your own company');

    await VerificationModel.updateOne(
      { _id: pending._id },
      { $set: { status: approve ? 'approved' : 'refused', reason, decidedBy: req.user!.sub } }
    );
    if (approve) await CompanyModel.updateOne({ _id: company._id }, { $set: { verified: true } });
    void notify({
      userId: String(company.ownerId),
      type: 'system',
      title: company.name,
      data: { company: company.name, event: approve ? 'verified' : 'refused' },
      body: reason,
      href: `/companies/${company.slug}/manage`
    });
    return ok(res, { verified: approve });
  })
);

/* ─── For the team ─── */
async function companyFor(req: Request, who: 'owner' | 'team') {
  const company = await CompanyModel.findOne({ slug: req.params.slug });
  const team = company ? teamOf(company) : [];
  const allowed = who === 'owner' ? team.slice(0, 1) : team;
  if (!company || !allowed.includes(req.user!.sub)) throw new HttpError(404, 'NOT_FOUND', 'Company');
  return company;
}

async function teamView(company: { ownerId: unknown; members?: unknown[] }) {
  const ids = teamOf(company as Parameters<typeof teamOf>[0]);
  const users = await UserModel.find({ _id: { $in: ids } })
    .select('handle name avatar headline')
    .lean();
  return ids.flatMap((id, i) => {
    const user = users.find((u) => String(u._id) === id);
    return user ? [{ ...user, id, owner: i === 0 }] : [];
  });
}

companyTeamRouter.get(
  '/:slug/team',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await teamView(await companyFor(req, 'team'))))
);

companyTeamRouter.post(
  '/:slug/team',
  authRequired,
  asyncHandler(async (req, res) => {
    const company = await companyFor(req, 'owner');
    const handle = z
      .object({ handle: z.string().trim().min(1).max(60) })
      .parse(req.body)
      .handle.replace(/^@/, '');
    const user = await UserModel.findOne({ handle }).select('role').lean();
    if (!user) throw new HttpError(404, 'NO_SUCH_MEMBER', 'Nobody has this username');
    if (!['recruiter', 'company'].includes(user.role)) {
      throw new HttpError(409, 'NOT_A_RECRUITER', 'This account is not a recruiter account');
    }
    if (teamOf(company).length >= MAX_TEAM) throw new HttpError(409, 'TEAM_FULL', 'The team is full');
    const id = String(user._id);
    if (!teamOf(company).includes(id)) {
      await CompanyModel.updateOne({ _id: company._id }, { $addToSet: { members: user._id } });
      void notify({
        userId: id,
        type: 'system',
        actorId: req.user!.sub,
        title: company.name,
        data: { company: company.name, event: 'joined' },
        href: `/companies/${company.slug}/manage`
      });
    }
    return created(res, await teamView(await companyFor(req, 'owner')));
  })
);

/** The owner removes someone, or a member leaves. */
companyTeamRouter.delete(
  '/:slug/team/:userId',
  authRequired,
  asyncHandler(async (req, res) => {
    const leaving = req.params.userId === req.user!.sub;
    const company = await companyFor(req, leaving ? 'team' : 'owner');
    if (req.params.userId === String(company.ownerId)) {
      throw new HttpError(400, 'VALIDATION', 'The owner cannot leave the company');
    }
    await CompanyModel.updateOne({ _id: company._id }, { $pull: { members: req.params.userId } });
    return ok(res, { removed: true });
  })
);

companyTeamRouter.get(
  '/:slug/insights',
  authRequired,
  asyncHandler(async (req, res) => {
    const company = await companyFor(req, 'team');
    const [jobs, byStatus] = await Promise.all([
      JobModel.find({ companyId: company._id })
        .select('title status viewsCount applicantsCount')
        .sort({ applicantsCount: -1, createdAt: -1 })
        .lean(),
      ApplicationModel.aggregate<{ _id: string; count: number }>([
        { $match: { companyId: company._id } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
      ])
    ]);
    return ok(res, {
      openJobs: jobs.filter((j) => j.status === 'open').length,
      views: jobs.reduce((sum, j) => sum + (j.viewsCount ?? 0), 0),
      applications: byStatus.reduce((sum, s) => sum + s.count, 0),
      followers: company.followersCount ?? 0,
      byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
      jobs: jobs.slice(0, 20)
    });
  })
);

/* ─── Verification: the owner's side ─── */
const RequestDto = z.object({
  registryNumber: z
    .string()
    .trim()
    .min(5)
    .max(40)
    .regex(/^[0-9A-Za-z /-]+$/, 'Digits, letters, spaces, / and - only'),
  contact: z.string().trim().email().max(120)
});

companyTeamRouter.get(
  '/:slug/verification',
  authRequired,
  asyncHandler(async (req, res) => {
    const company = await companyFor(req, 'owner');
    const last = await VerificationModel.findOne({ companyId: company._id })
      .sort({ createdAt: -1 })
      .select('status reason createdAt')
      .lean();
    return ok(res, { verified: company.verified, request: last });
  })
);

companyTeamRouter.post(
  '/:slug/verification',
  authRequired,
  asyncHandler(async (req, res) => {
    const company = await companyFor(req, 'owner');
    const data = RequestDto.parse(req.body);
    if (company.verified || (await VerificationModel.exists({ companyId: company._id, status: 'pending' }))) {
      throw new HttpError(409, 'CONFLICT', 'Already verified or waiting for an answer');
    }
    const { status, createdAt } = await VerificationModel.create({
      ...data,
      companyId: company._id,
      requestedBy: req.user!.sub
    });
    return created(res, { verified: false, request: { status, createdAt } });
  })
);
