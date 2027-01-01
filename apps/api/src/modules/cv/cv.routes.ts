import { Router } from 'express';
import { z } from 'zod';
import crypto from 'crypto';
import { CvModel, CvVersionModel, LANGUAGE_CODES, TEMPLATES, SECTION_TYPES, type SectionType } from './cv.model';
import { keepVersionOnceInAWhile, listVersions, restoreVersion } from './versions';
import { UserModel } from '../auth/auth.model';
import { ProfileModel } from '../users/profile.model';
import { metered } from '../ai/usage';
import { authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok, created } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { limitPerMinute } from '../../middleware/rateLimit';
import { LanguageDto } from '../ai/services/generate';
import { CV_HELP, cvHelp } from '../ai/studio.service';
import { awardXp } from '../gamification/xp.service';

export const cvRouter = Router();

const SectionDto = z.object({
  id: z.string(),
  type: z.enum(SECTION_TYPES),
  title: z.string().optional(),
  visible: z.boolean().optional(),
  items: z.array(z.record(z.unknown())).optional(),
  content: z.string().optional()
});

/** A plain CSS colour: no url(), which would make every reader's browser call it. */
const Accent = z
  .string()
  .max(60)
  .regex(/^[#\w\s(),.%-]+$/);
const TitlesDto = z.record(z.enum(SECTION_TYPES), z.string().trim().min(1).max(60)).optional();

const CreateDto = z.object({
  title: z.string().min(1).max(120).optional(),
  template: z.enum(TEMPLATES).optional(),
  accent: Accent.optional(),
  language: z.enum(LANGUAGE_CODES).optional(),
  /** Section headings in the member's language. */
  titles: TitlesDto
});

const UpdateDto = z.object({
  title: z.string().min(1).max(120).optional(),
  template: z.enum(TEMPLATES).optional(),
  accent: Accent.optional(),
  language: z.enum(LANGUAGE_CODES).optional(),
  sections: z.array(SectionDto).optional()
});

const DuplicateDto = z.object({ title: z.string().trim().min(1).max(140).optional() });

type Titles = z.infer<typeof TitlesDto>;

async function ownCv(id: string, userId: string) {
  const cv = await CvModel.findOne({ _id: id, userId }).lean();
  if (!cv) throw new HttpError(404, 'NOT_FOUND', 'CV');
  return cv;
}

/** First draft of a CV, filled with what the member already wrote in their profile. */
async function firstSections(userId: string, titles: Titles) {
  const [user, profile] = await Promise.all([
    UserModel.findById(userId).select('name email headline bio location skills').lean(),
    ProfileModel.findOne({ userId }).lean()
  ]);
  const month = (d?: Date | null) => d?.toISOString().slice(0, 7) ?? '';
  const section = (type: SectionType, body: { items?: object[]; content?: string }) => ({
    id: crypto.randomUUID(),
    type,
    title: titles?.[type] ?? type[0].toUpperCase() + type.slice(1),
    visible: true,
    items: [],
    ...body
  });
  const experience = (profile?.experience ?? []).map((e) => ({
    company: e.company ?? '',
    role: e.role ?? '',
    start: month(e.start),
    end: month(e.end),
    current: !!e.current,
    location: e.location ?? '',
    description: e.description ?? ''
  }));
  const education = (profile?.education ?? []).map((e) => ({
    school: e.school ?? '',
    degree: e.degree ?? '',
    field: e.field ?? '',
    start: month(e.start),
    end: month(e.end)
  }));
  const emptyJob = { company: '', role: '', start: '', end: '', current: false, location: '', description: '' };
  const emptySchool = { school: '', degree: '', field: '', start: '', end: '' };
  const { name, headline, email, location, bio } = user ?? {};

  return [
    section('personal', {
      items: [
        {
          name: name ?? '',
          headline: headline ?? '',
          email: email ?? '',
          phone: '',
          location: location ?? '',
          website: ''
        }
      ]
    }),
    section('summary', { content: bio ?? '' }),
    section('experience', { items: experience.length ? experience : [emptyJob] }),
    section('education', { items: education.length ? education : [emptySchool] }),
    section('skills', { items: (user?.skills ?? []).map((skill) => ({ name: skill })) }),
    section('projects', {
      items: (profile?.portfolio ?? []).map((p) => ({
        title: p.title ?? '',
        url: p.url ?? '',
        description: p.description ?? ''
      }))
    }),
    section('languages', { items: (profile?.languages ?? []).map((l) => ({ name: l.name, level: l.level })) }),
    section('links', { items: [] })
  ];
}

cvRouter.get(
  '/',
  authRequired,
  asyncHandler(async (req, res) => {
    const list = await CvModel.find({ userId: req.user!.sub }).sort({ lastEditedAt: -1 }).lean();
    return ok(res, list);
  })
);

cvRouter.get(
  '/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    return ok(res, await ownCv(req.params.id, req.user!.sub));
  })
);

cvRouter.post(
  '/',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = CreateDto.parse(req.body ?? {});
    const cv = await CvModel.create({
      userId: req.user!.sub,
      title: data.title ?? 'Untitled CV',
      template: data.template ?? 'minimal',
      accent: data.accent,
      language: data.language,
      sections: await firstSections(req.user!.sub, data.titles)
    });
    void awardXp(req.user!.sub, 'cv.create');
    return created(res, cv);
  })
);

cvRouter.patch(
  '/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = UpdateDto.parse(req.body);
    await keepVersionOnceInAWhile(await ownCv(req.params.id, req.user!.sub));
    const cv = await CvModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.sub },
      { $set: { ...data, lastEditedAt: new Date() } },
      { returnDocument: 'after' }
    ).lean();
    if (!cv) throw new HttpError(404, 'NOT_FOUND', 'CV');
    return ok(res, cv);
  })
);

cvRouter.post(
  '/:id/duplicate',
  authRequired,
  asyncHandler(async (req, res) => {
    const { title } = DuplicateDto.parse(req.body ?? {});
    const original = await ownCv(req.params.id, req.user!.sub);
    const dup = await CvModel.create({
      userId: req.user!.sub,
      title: title ?? `${original.title} (2)`,
      template: original.template,
      accent: original.accent,
      language: original.language,
      sections: (original.sections ?? []).map((s) => ({ ...s, id: crypto.randomUUID() }))
    });
    return created(res, dup);
  })
);

cvRouter.delete(
  '/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const { deletedCount } = await CvModel.deleteOne({ _id: req.params.id, userId: req.user!.sub });
    if (deletedCount) await CvVersionModel.deleteMany({ cvId: req.params.id });
    return ok(res, { ok: true });
  })
);

cvRouter.get(
  '/:id/versions',
  authRequired,
  asyncHandler(async (req, res) => {
    const cv = await ownCv(req.params.id, req.user!.sub);
    return ok(res, await listVersions(cv._id));
  })
);

cvRouter.post(
  '/:id/versions/:versionId/restore',
  authRequired,
  asyncHandler(async (req, res) => {
    const restored = await restoreVersion(await ownCv(req.params.id, req.user!.sub), req.params.versionId);
    if (!restored) throw new HttpError(404, 'NOT_FOUND', 'Version');
    return ok(res, restored);
  })
);

cvRouter.post(
  '/:id/publish',
  authRequired,
  asyncHandler(async (req, res) => {
    const cv = await CvModel.findOne({ _id: req.params.id, userId: req.user!.sub });
    if (!cv) throw new HttpError(404, 'NOT_FOUND', 'CV');
    // Keep the first link: recruiters may already have it.
    cv.publicSlug ??= crypto.randomBytes(6).toString('hex');
    await cv.save();
    return ok(res, { publicSlug: cv.publicSlug });
  })
);

cvRouter.delete(
  '/:id/publish',
  authRequired,
  asyncHandler(async (req, res) => {
    const cv = await CvModel.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!.sub },
      { $unset: { publicSlug: 1 } }
    );
    if (!cv) throw new HttpError(404, 'NOT_FOUND', 'CV');
    return ok(res, { ok: true });
  })
);

cvRouter.get(
  '/public/:slug',
  asyncHandler(async (req, res) => {
    const cv = await CvModel.findOne({ publicSlug: req.params.slug })
      .select('title template accent language sections')
      .lean();
    if (!cv) throw new HttpError(404, 'NOT_FOUND', 'CV');
    return ok(res, cv);
  })
);

const AiDto = z.object({
  kind: z.enum(CV_HELP),
  context: z.record(z.unknown()).default({}),
  language: LanguageDto
});

cvRouter.post(
  '/ai/suggest',
  authRequired,
  limitPerMinute(10),
  metered,
  asyncHandler(async (req, res) => {
    const { kind, context, language } = AiDto.parse(req.body);
    return ok(res, { suggestion: await cvHelp(kind, context, language) });
  })
);
