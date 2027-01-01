import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { authRequired } from '../../middleware/auth';
import { HttpError } from '../../middleware/error';
import { requirePermission } from '../../middleware/rbac';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { webUrl } from '../../utils/webUrl';
import { UserModel } from '../auth/auth.model';
import { matchService } from '../match/match.service';
import { notify } from '../notifications/notify.service';
import { APPLICATION_STATUSES, ApplicationModel, INTERVIEW_MODES, JobModel } from './jobs.model';
import { managedJobs } from './team';

/** What a recruiter does with the applications to their jobs. Mounted at /jobs. */
export const recruitingRouter = Router();
const guard = [authRequired, requirePermission('application.review')];

/** An application to one of this recruiter's jobs, still in the running. */
async function openApplication(id: string, userId: string) {
  const app = await ApplicationModel.findById(id);
  if (!app) throw new HttpError(404, 'NOT_FOUND', 'Application');
  const mine = await JobModel.exists({ _id: app.jobId, ...(await managedJobs(userId)) });
  if (!mine) throw new HttpError(403, 'FORBIDDEN', 'Not your job');
  if (app.status === 'withdrawn') throw new HttpError(409, 'CONFLICT', 'The candidate withdrew');
  return app;
}

type OpenApplication = Awaited<ReturnType<typeof openApplication>>;

function tellCandidate(app: OpenApplication, actorId: string, data: Record<string, string>, body?: string) {
  void notify({
    userId: String(app.userId),
    type: 'application_status',
    actorId,
    target: { kind: 'job', id: String(app.jobId) },
    title: `Application moved to ${app.status}`,
    data: { status: app.status, ...data },
    body,
    href: '/jobs/applications',
    // Two updates within the hour are two pieces of news.
    groupable: false
  });
}

recruitingRouter.get(
  '/:id/applications',
  ...guard,
  asyncHandler(async (req, res) => {
    const job = await JobModel.findOne({ _id: req.params.id, ...(await managedJobs(req.user!.sub)) }).lean();
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    const apps = await ApplicationModel.find({ jobId: job._id }).sort({ createdAt: -1 }).lean();
    const users = await UserModel.find({ _id: { $in: apps.map((a) => a.userId) } })
      .select('handle name avatar headline location skills')
      .lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));
    const fits = await matchService.applicantFits(
      job,
      users.map((u) => String(u._id))
    );
    return ok(
      res,
      apps.map((a) => ({ ...a, applicant: byId.get(String(a.userId)), fit: fits.get(String(a.userId)) }))
    );
  })
);

const StatusDto = z.object({
  // Only the candidate can withdraw.
  status: z.enum(APPLICATION_STATUSES).exclude(['withdrawn']),
  note: z.string().max(1000).optional()
});

recruitingRouter.patch(
  '/applications/:id/status',
  ...guard,
  asyncHandler(async (req, res) => {
    const app = await openApplication(req.params.id, req.user!.sub);
    const { status, note } = StatusDto.parse(req.body);
    if (app.status === status) return ok(res, app);
    app.status = status;
    app.timeline.push({ status, at: new Date(), note, byUserId: new Types.ObjectId(req.user!.sub) });
    await app.save();
    tellCandidate(app, req.user!.sub, {}, note);
    return ok(res, app);
  })
);

recruitingRouter.patch(
  '/applications/:id/shortlist',
  ...guard,
  asyncHandler(async (req, res) => {
    const app = await openApplication(req.params.id, req.user!.sub);
    app.shortlisted = z.object({ shortlisted: z.boolean() }).parse(req.body).shortlisted;
    await app.save();
    return ok(res, app);
  })
);

const InterviewDto = z
  .object({
    at: z.coerce.date().refine((d) => d.getTime() > Date.now(), 'The interview must be in the future'),
    mode: z.enum(INTERVIEW_MODES),
    place: z.string().trim().min(3).max(300),
    note: z.string().trim().max(1000).optional()
  })
  // The candidate clicks it: http(s) only.
  .refine((i) => i.mode !== 'online' || webUrl.safeParse(i.place).success, {
    path: ['place'],
    message: 'Give the link of the meeting'
  });

/** Plans the interview, or moves it. */
recruitingRouter.put(
  '/applications/:id/interview',
  ...guard,
  asyncHandler(async (req, res) => {
    const app = await openApplication(req.params.id, req.user!.sub);
    if (app.status === 'rejected') throw new HttpError(409, 'CONFLICT', 'This application was rejected');
    const interview = InterviewDto.parse(req.body);
    app.interview = interview;
    if (app.status !== 'interview') {
      app.status = 'interview';
      app.timeline.push({ status: 'interview', at: new Date(), byUserId: new Types.ObjectId(req.user!.sub) });
    }
    await app.save();
    tellCandidate(app, req.user!.sub, { interviewAt: interview.at.toISOString() }, interview.place);
    return ok(res, app);
  })
);

recruitingRouter.delete(
  '/applications/:id/interview',
  ...guard,
  asyncHandler(async (req, res) => {
    const app = await openApplication(req.params.id, req.user!.sub);
    if (!app.interview) throw new HttpError(404, 'NOT_FOUND', 'Interview');
    app.interview = undefined;
    await app.save();
    tellCandidate(app, req.user!.sub, { interviewCancelled: 'yes' });
    return ok(res, app);
  })
);
