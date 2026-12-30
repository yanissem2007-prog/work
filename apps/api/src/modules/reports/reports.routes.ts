import { Router } from 'express';
import { z } from 'zod';
import { isValidObjectId, type Model } from 'mongoose';
import { authRequired } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { HttpError } from '../../middleware/error';
import { limitPerMinute } from '../../middleware/rateLimit';
import { asyncHandler } from '../../utils/asyncHandler';
import { created, ok } from '../../utils/response';
import { UserModel } from '../auth/auth.model';
import { JobModel } from '../jobs/jobs.model';
import { CommentModel } from '../posts/comments.model';
import { PostModel } from '../posts/posts.model';
import { REPORT_KINDS, REPORT_REASONS, ReportModel } from './reports.model';

export const reportRouter = Router();
reportRouter.use(authRequired);

type Kind = (typeof REPORT_KINDS)[number];
const TARGETS = { post: PostModel, comment: CommentModel, user: UserModel, job: JobModel } as unknown as Record<
  Kind,
  Model<unknown>
>;

const ReportDto = z.object({
  kind: z.enum(REPORT_KINDS),
  targetId: z.string().refine((id) => isValidObjectId(id), 'Invalid id'),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional()
});

reportRouter.post(
  '/',
  limitPerMinute(10),
  asyncHandler(async (req, res) => {
    const { kind, targetId, reason, details } = ReportDto.parse(req.body);
    if (!(await TARGETS[kind].exists({ _id: targetId }))) throw new HttpError(404, 'NOT_FOUND', 'Reported item');
    await ReportModel.updateOne(
      { reporterId: req.user!.sub, kind, targetId },
      { $set: { reason, details } },
      { upsert: true }
    );
    return created(res, { reported: true });
  })
);

/** Queue for moderators, with the text that was reported. */
reportRouter.get(
  '/',
  requirePermission('post.moderate'),
  asyncHandler(async (_req, res) => {
    const reports = await ReportModel.find({ status: 'open' }).sort({ createdAt: -1 }).limit(100).lean();
    const items = await Promise.all(
      reports.map(async (r) => {
        const target = (await TARGETS[r.kind]
          .findById(r.targetId)
          .select('content title name handle')
          .lean()) as Record<string, string> | null;
        return { ...r, preview: target ? (target.content ?? target.title ?? target.name) : null };
      })
    );
    return ok(res, items);
  })
);

const DecisionDto = z.object({ action: z.enum(['dismiss', 'remove']) });

reportRouter.patch(
  '/:id',
  requirePermission('post.moderate'),
  asyncHandler(async (req, res) => {
    const { action } = DecisionDto.parse(req.body);
    const report = await ReportModel.findOne({ _id: req.params.id, status: 'open' });
    if (!report) throw new HttpError(404, 'NOT_FOUND', 'Report');
    const target = { kind: report.kind, targetId: report.targetId };

    if (action === 'remove') {
      const { kind, targetId } = target;
      if (kind === 'post') await PostModel.updateOne({ _id: targetId }, { $set: { deletedAt: new Date() } });
      else if (kind === 'job') await JobModel.updateOne({ _id: targetId }, { $set: { status: 'closed' } });
      else if (kind === 'comment') {
        const removed = await CommentModel.findOneAndUpdate(
          { _id: targetId, deletedAt: null },
          { $set: { deletedAt: new Date() } }
        );
        if (removed) await PostModel.updateOne({ _id: removed.postId }, { $inc: { 'stats.comments': -1 } });
      } else throw new HttpError(400, 'VALIDATION', 'Accounts are suspended by an administrator, not from here');
    }
    // One decision settles every open report about the same item.
    const { modifiedCount } = await ReportModel.updateMany(
      { ...target, status: 'open' },
      { $set: { status: action === 'remove' ? 'removed' : 'dismissed', handledBy: req.user!.sub } }
    );
    return ok(res, { settled: modifiedCount });
  })
);
