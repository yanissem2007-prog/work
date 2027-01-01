import { Router } from 'express';
import { z } from 'zod';
import mongoose from 'mongoose';
import { fold } from '@work/types/wilayas';
import {
  JobModel,
  ApplicationModel,
  SavedJobModel,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  APPLICATION_STATUSES
} from './jobs.model';
import { CompanyModel } from './company.model';
import { JobQuery, jobFacets, listJobs, similarJobs, visibleJobs, withCompany } from './jobs.query';
import { skillSpellings } from './skills';
import { announceJob } from './alerts.service';
import { alertRouter } from './alerts.routes';
import { authOptional, authRequired } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok, created } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { UserModel } from '../auth/auth.model';
import { getIO } from '../../sockets/registry';
import { awardXp } from '../gamification/xp.service';
import { notify } from '../notifications/notify.service';

const {
  Types: { ObjectId }
} = mongoose;
export const jobRouter = Router();

jobRouter.use('/alerts', alertRouter);

/* ─── List: filters, search, stable cursor (see jobs.query.ts) ─── */
jobRouter.get(
  '/',
  authOptional,
  asyncHandler(async (req, res) => {
    const { items, cursor } = await listJobs(JobQuery.parse(req.query), req.user?.sub);
    return ok(res, items, { cursor });
  })
);

/* ─── Facets (counts for filter UI) ─── */
jobRouter.get(
  '/facets',
  asyncHandler(async (req, res) => ok(res, await jobFacets(JobQuery.parse(req.query))))
);

/* ─── Saved + applied (must be before /:id) ─── */
jobRouter.get(
  '/saved',
  authRequired,
  asyncHandler(async (req, res) => {
    const saves = await SavedJobModel.find({ userId: req.user!.sub }).sort({ createdAt: -1 }).lean();
    const jobs = await withCompany(await JobModel.find({ _id: { $in: saves.map((s) => s.jobId) } }).lean());
    const byId = new Map(jobs.map((j) => [String(j._id), j]));
    // Most recently saved first, skipping jobs that no longer exist.
    return ok(
      res,
      saves.flatMap((s) => byId.get(String(s.jobId)) ?? []).map((j) => ({ ...j, saved: true }))
    );
  })
);

jobRouter.get(
  '/applications',
  authRequired,
  asyncHandler(async (req, res) => {
    const apps = await ApplicationModel.find({ userId: req.user!.sub }).sort({ createdAt: -1 }).lean();
    const jobs = await withCompany(await JobModel.find({ _id: { $in: apps.map((a) => a.jobId) } }).lean());
    const byJob = new Map(jobs.map((j) => [String(j._id), j]));
    return ok(
      res,
      apps.map((a) => ({ ...a, job: byJob.get(String(a.jobId)) }))
    );
  })
);

jobRouter.get(
  '/recommended',
  authRequired,
  asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.user!.sub).select('skills').lean();
    const skills = skillSpellings(user?.skills);
    const filter = skills.length ? { ...visibleJobs(), skillsNorm: { $in: skills } } : visibleJobs();
    const jobs = await JobModel.find(filter).sort({ createdAt: -1 }).limit(12).lean();
    return ok(res, await withCompany(jobs));
  })
);

/* ─── Recruiter dashboards (also before /:id) ─── */
jobRouter.get(
  '/manage/mine',
  authRequired,
  requirePermission('job.create', 'job.manage'),
  asyncHandler(async (req, res) => {
    const jobs = await JobModel.find({ recruiterId: req.user!.sub }).sort({ createdAt: -1 }).lean();
    return ok(res, jobs);
  })
);

/* ─── Detail ─── */
jobRouter.get(
  '/:id/similar',
  asyncHandler(async (req, res) => {
    const job = await JobModel.findById(req.params.id).select('+skillsNorm').lean();
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    return ok(res, await similarJobs(job));
  })
);

jobRouter.get(
  '/:id',
  authOptional,
  asyncHandler(async (req, res) => {
    const job = await JobModel.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ['open', 'closed'] } },
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).lean();
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    const company = await CompanyModel.findById(job.companyId).lean();
    const saved = req.user && !!(await SavedJobModel.exists({ jobId: job._id, userId: req.user.sub }));
    return ok(res, { ...job, company, saved });
  })
);

/* ─── Create / edit / delete (recruiter or company) ─── */
const CreateDto = z.object({
  companyId: z.string(),
  title: z.string().trim().min(3).max(120),
  description: z.string().min(20).max(20000),
  type: z.enum(JOB_TYPES).default('full-time'),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).default('mid'),
  remote: z.boolean().default(false),
  hybrid: z.boolean().default(false),
  // null clears the field when editing.
  location: z.string().max(160).nullish(),
  region: z.string().max(60).nullish(),
  salaryMin: z.number().int().min(0).nullish(),
  salaryMax: z.number().int().min(0).nullish(),
  currency: z.string().length(3).optional(),
  skills: z.array(z.string()).max(20).optional(),
  responsibilities: z.array(z.string().trim().min(1).max(300)).max(15).optional(),
  benefits: z.array(z.string()).max(20).optional(),
  applyUrl: z
    .string()
    .url()
    .regex(/^https?:/i)
    .optional(),
  expiresAt: z.coerce.date().nullish()
});

/** Rules across fields, checked on what the job will be once saved. */
function assertConsistent(job: {
  remote?: boolean | null;
  hybrid?: boolean | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
}) {
  if (job.remote && job.hybrid) throw new HttpError(400, 'VALIDATION', 'A job is either remote or hybrid');
  if (job.salaryMin && job.salaryMax && job.salaryMin > job.salaryMax) {
    throw new HttpError(400, 'VALIDATION', 'The minimum salary is above the maximum');
  }
}

/** The same opening posted twice clutters every search. Close the first one to post it again. */
async function assertNotDuplicate(job: z.infer<typeof CreateDto>) {
  const open = await JobModel.find({ companyId: job.companyId, status: 'open', type: job.type })
    .select('title location')
    .lean();
  const same = (a?: string | null, b?: string | null) => fold(a ?? '').trim() === fold(b ?? '').trim();
  if (open.some((o) => same(o.title, job.title) && same(o.location, job.location))) {
    throw new HttpError(409, 'DUPLICATE_JOB', 'This job is already open. Edit it or close it first.');
  }
}

jobRouter.post(
  '/',
  authRequired,
  requirePermission('job.create'),
  asyncHandler(async (req, res) => {
    const data = CreateDto.parse(req.body);
    assertConsistent(data);
    if (data.expiresAt && data.expiresAt < new Date()) {
      throw new HttpError(400, 'VALIDATION', 'The deadline is in the past');
    }
    const company = await CompanyModel.findOne({ _id: data.companyId });
    if (!company) throw new HttpError(404, 'NOT_FOUND', 'Company');
    if (String(company.ownerId) !== req.user!.sub && !company.members?.map(String).includes(req.user!.sub)) {
      throw new HttpError(403, 'FORBIDDEN', 'Not a company member');
    }
    await assertNotDuplicate(data);
    const job = await JobModel.create({ ...data, recruiterId: req.user!.sub });
    await CompanyModel.updateOne({ _id: company._id }, { $inc: { jobsCount: 1 } });
    void announceJob(job._id);
    getIO()?.emit('job:new', { id: String(job._id), companyId: String(company._id), title: job.title });
    return created(res, job);
  })
);

// Whitelist of editable fields. The company cannot change (that would let a
// recruiter re-badge a job under another company's name), and counters,
// ownership and embeddings are server-owned.
const UpdateDto = CreateDto.omit({ companyId: true })
  .partial()
  .extend({ status: z.enum(['open', 'closed', 'draft']).optional() });

jobRouter.patch(
  '/:id',
  authRequired,
  requirePermission('job.manage'),
  asyncHandler(async (req, res) => {
    const changes = UpdateDto.parse(req.body);
    const job = await JobModel.findOne({ _id: req.params.id, recruiterId: req.user!.sub });
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    // save(), not findOneAndUpdate(): the hook recomputes the derived fields.
    job.set(changes);
    assertConsistent(job);
    await job.save();
    void announceJob(job._id);
    return ok(res, job);
  })
);

jobRouter.delete(
  '/:id',
  authRequired,
  requirePermission('job.manage'),
  asyncHandler(async (req, res) => {
    const job = await JobModel.findOneAndUpdate(
      { _id: req.params.id, recruiterId: req.user!.sub },
      { $set: { status: 'closed' } }
    );
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    return ok(res, { ok: true });
  })
);

/* ─── Save / unsave ─── */
jobRouter.post(
  '/:id/save',
  authRequired,
  asyncHandler(async (req, res) => {
    const existing = await SavedJobModel.findOneAndDelete({ jobId: req.params.id, userId: req.user!.sub });
    if (existing) return ok(res, { saved: false });
    await SavedJobModel.create({ jobId: req.params.id, userId: req.user!.sub });
    return ok(res, { saved: true });
  })
);

/* ─── Apply ─── */
const ApplyDto = z.object({
  // Recruiters click this: http(s) only.
  cvUrl: z
    .string()
    .url()
    .regex(/^https?:/i)
    .optional(),
  coverLetter: z.string().max(4000).optional()
});

jobRouter.post(
  '/:id/apply',
  authRequired,
  requirePermission('job.apply'),
  asyncHandler(async (req, res) => {
    const job = await JobModel.findOne({ _id: req.params.id, ...visibleJobs() });
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    if (String(job.recruiterId) === req.user!.sub) throw new HttpError(400, 'SELF', 'This is your own job');
    const data = ApplyDto.parse(req.body);
    const existing = await ApplicationModel.findOne({ jobId: job._id, userId: req.user!.sub });
    if (existing) throw new HttpError(409, 'CONFLICT', 'Already applied');

    const app = await ApplicationModel.create({
      jobId: job._id,
      userId: req.user!.sub,
      companyId: job.companyId,
      cvUrl: data.cvUrl,
      coverLetter: data.coverLetter,
      timeline: [{ status: 'submitted', at: new Date(), byUserId: new ObjectId(req.user!.sub) }]
    });
    await JobModel.updateOne({ _id: job._id }, { $inc: { applicantsCount: 1 } });
    void awardXp(req.user!.sub, 'job.apply', { jobId: String(job._id) });
    void notify({
      userId: String(job.recruiterId),
      type: 'job_application',
      actorId: req.user!.sub,
      target: { kind: 'job', id: String(job._id) },
      title: `applied to ${job.title}`,
      data: { job: job.title },
      href: `/jobs/manage`
    });
    return created(res, app);
  })
);

/* ─── Recruiter — applications received ─── */
jobRouter.get(
  '/:id/applications',
  authRequired,
  requirePermission('application.review'),
  asyncHandler(async (req, res) => {
    const job = await JobModel.findOne({ _id: req.params.id, recruiterId: req.user!.sub }).lean();
    if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
    const apps = await ApplicationModel.find({ jobId: job._id }).sort({ createdAt: -1 }).lean();
    const users = await UserModel.find({ _id: { $in: apps.map((a) => a.userId) } })
      .select('handle name avatar headline location skills')
      .lean();
    const byId = new Map(users.map((u) => [String(u._id), u]));
    return ok(
      res,
      apps.map((a) => ({ ...a, applicant: byId.get(String(a.userId)) }))
    );
  })
);

const StatusDto = z.object({
  // Only the candidate can withdraw.
  status: z.enum(APPLICATION_STATUSES).exclude(['withdrawn']),
  note: z.string().max(1000).optional()
});

jobRouter.patch(
  '/applications/:id/status',
  authRequired,
  requirePermission('application.review'),
  asyncHandler(async (req, res) => {
    const app = await ApplicationModel.findById(req.params.id);
    if (!app) throw new HttpError(404, 'NOT_FOUND', 'Application');
    const job = await JobModel.findById(app.jobId).select('recruiterId').lean();
    if (String(job?.recruiterId) !== req.user!.sub) throw new HttpError(403, 'FORBIDDEN', 'Not your job');

    const { status, note } = StatusDto.parse(req.body);
    if (app.status === 'withdrawn') throw new HttpError(409, 'CONFLICT', 'The candidate withdrew');
    if (app.status === status) return ok(res, app);
    app.status = status;
    app.timeline.push({ status, at: new Date(), note, byUserId: new ObjectId(req.user!.sub) });
    await app.save();
    void notify({
      userId: String(app.userId),
      type: 'application_status',
      actorId: req.user!.sub,
      target: { kind: 'job', id: String(app.jobId) },
      title: `Application moved to ${status}`,
      data: { status },
      body: note,
      href: '/jobs/applications'
    });
    return ok(res, app);
  })
);

jobRouter.post(
  '/applications/:id/withdraw',
  authRequired,
  asyncHandler(async (req, res) => {
    const app = await ApplicationModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.sub, status: { $nin: ['withdrawn', 'rejected'] } },
      {
        $set: { status: 'withdrawn', withdrawnAt: new Date() },
        $push: { timeline: { status: 'withdrawn', at: new Date(), byUserId: new ObjectId(req.user!.sub) } }
      },
      { new: true }
    );
    if (!app) throw new HttpError(404, 'NOT_FOUND', 'Application');
    return ok(res, app);
  })
);
