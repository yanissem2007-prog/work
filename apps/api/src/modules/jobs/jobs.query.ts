import { z } from 'zod';
import mongoose, { type SortOrder } from 'mongoose';
import { fold, isWilayaCode, wilayasWithin } from '@work/types/wilayas';
import { JobModel, SavedJobModel, JOB_TYPES, EXPERIENCE_LEVELS } from './jobs.model';
import { CompanyModel } from './company.model';
import { skillSpellings } from './skills';
import { HttpError } from '../../middleware/error';

const {
  Types: { ObjectId }
} = mongoose;

const MAX_PAGE = 40;

/** "a,b" → ['a','b'], checked against the allowed values. */
const csv = <T extends string>(allowed?: readonly T[]) =>
  z
    .string()
    .transform((s) => s.split(',').filter(Boolean) as T[])
    .refine((list) => !allowed || list.every((v) => allowed.includes(v)), 'Unknown value')
    .optional();

export const JobQuery = z.object({
  q: z.string().trim().max(120).optional(),
  type: csv(JOB_TYPES),
  experience: csv(EXPERIENCE_LEVELS),
  remote: z.enum(['true', 'false']).optional(),
  hybrid: z.enum(['true', 'false']).optional(),
  region: csv<string>(),
  skills: csv<string>(),
  company: z
    .string()
    .refine((id) => ObjectId.isValid(id), 'Invalid company')
    .optional(),
  salaryMin: z.coerce.number().int().min(0).optional(),
  wilaya: z.string().refine(isWilayaCode, 'Unknown wilaya').optional(),
  /** Widens `wilaya` to every wilaya within this many kilometres. */
  radius: z.coerce.number().int().min(0).max(2500).optional(),
  sort: z.enum(['recent', 'salary']).default('recent'),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE).default(20),
  cursor: z.string().optional()
});
export type JobQueryInput = z.infer<typeof JobQuery>;

type Clause = Record<string, unknown>;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Open and not past its closing date. Every public listing starts from this. */
export const visibleJobs = (): Clause => ({
  status: 'open',
  $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }]
});

/**
 * Search as people type: every word must start a word of the job (title,
 * skills, place) or of the company name, accents and case ignored. "dev oran"
 * finds "Développeur Mobile" in Oran.
 */
async function textClauses(q: string): Promise<Clause[]> {
  const words = fold(q).split(/\s+/).filter(Boolean).slice(0, 6);
  return Promise.all(
    words.map(async (word) => {
      const startsWord = new RegExp(`(^|[\\s(/-])${escapeRegex(word)}`);
      const companies = await CompanyModel.find({ name: new RegExp(`(^|\\s)${escapeRegex(word)}`, 'i') }).distinct(
        '_id'
      );
      return { $or: [{ searchText: startsWord }, { companyId: { $in: companies } }] };
    })
  );
}

/** Mongo filter for a query. `omit` leaves one dimension out, for its own facet counts. */
export async function buildJobFilter(query: JobQueryInput, omit?: keyof JobQueryInput): Promise<Clause> {
  const on = (key: keyof JobQueryInput) => key !== omit && query[key] !== undefined;
  const and: Clause[] = [visibleJobs()];

  if (on('q') && query.q) and.push(...(await textClauses(query.q)));
  if (on('type')) and.push({ type: { $in: query.type } });
  if (on('experience')) and.push({ experienceLevel: { $in: query.experience } });
  // Both ticked means "either": no job is remote and hybrid at once.
  const workplaces = (['remote', 'hybrid'] as const).filter((w) => query[w] === 'true');
  if (workplaces.length) {
    and.push({ $or: workplaces.map((w) => ({ [w]: true })) });
  }
  if (on('region')) and.push({ region: { $in: query.region } });
  if (on('skills')) and.push({ skillsNorm: { $in: skillSpellings(query.skills) } });
  if (on('company')) and.push({ companyId: new ObjectId(query.company) });
  // A job qualifies when its range reaches the wanted salary.
  if (on('salaryMin') && query.salaryMin) {
    and.push({ $or: [{ salaryMax: { $gte: query.salaryMin } }, { salaryMin: { $gte: query.salaryMin } }] });
  }
  if (on('wilaya') && query.wilaya) {
    and.push({ remote: false, wilaya: { $in: wilayasWithin(query.wilaya, query.radius ?? 0) } });
  }
  return { $and: and };
}

const Cursor = z.tuple([z.union([z.string(), z.number(), z.null()]), z.string()]);

const encodeCursor = (value: string | number | null, id: string) =>
  Buffer.from(JSON.stringify([value, id])).toString('base64url');

function decodeCursor(raw: string): z.infer<typeof Cursor> {
  try {
    const parsed = Cursor.parse(JSON.parse(Buffer.from(raw, 'base64url').toString()));
    if (ObjectId.isValid(parsed[1])) return parsed;
  } catch {
    // falls through to the 400 below
  }
  throw new HttpError(400, 'VALIDATION', 'Invalid cursor');
}

/** Rows strictly after the cursor. The id breaks ties, so no job is skipped or repeated. */
function afterCursor(sort: JobQueryInput['sort'], raw: string): Clause {
  const [value, id] = decodeCursor(raw);
  const _id = { $lt: new ObjectId(id) };
  if (sort === 'recent') {
    const at = new Date(value ?? 0);
    return { $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id }] };
  }
  if (value === null) return { salaryMin: null, _id };
  return { $or: [{ salaryMin: { $lt: value } }, { salaryMin: value, _id }, { salaryMin: null }] };
}

const SORTS: Record<JobQueryInput['sort'], Record<string, SortOrder>> = {
  recent: { createdAt: -1, _id: -1 },
  salary: { salaryMin: -1, _id: -1 }
};

/** Attaches the company to each job in one query. */
export async function withCompany<T extends { companyId: unknown }>(jobs: T[]) {
  const companies = await CompanyModel.find({ _id: { $in: jobs.map((j) => j.companyId) } })
    .select('name slug logo verified demo location')
    .lean();
  const byId = new Map(companies.map((c) => [String(c._id), c]));
  return jobs.map((j) => ({ ...j, company: byId.get(String(j.companyId)) }));
}

/** Open jobs closest to this one: shared skills first, then the same level or wilaya. */
export async function similarJobs(job: {
  _id: unknown;
  skillsNorm?: string[];
  wilaya?: string | null;
  experienceLevel?: string;
}) {
  const skills = skillSpellings(job.skillsNorm);
  const near: Clause[] = [{ skillsNorm: { $in: skills } }];
  if (job.wilaya) near.push({ wilaya: job.wilaya });
  const pool = await JobModel.find({ $and: [visibleJobs(), { _id: { $ne: job._id } }, { $or: near }] })
    .select('+skillsNorm -searchText')
    .sort({ createdAt: -1 })
    .limit(60)
    .lean();
  const closeness = (j: (typeof pool)[number]) =>
    3 * (j.skillsNorm ?? []).filter((s) => skills.includes(s)).length +
    (j.wilaya && j.wilaya === job.wilaya ? 2 : 0) +
    (j.experienceLevel === job.experienceLevel ? 1 : 0);
  const best = pool.sort((a, b) => closeness(b) - closeness(a)).slice(0, 4);
  return withCompany(best.map(({ skillsNorm: _skillsNorm, ...j }) => j));
}

export async function listJobs(query: JobQueryInput, viewerId?: string) {
  const filter = await buildJobFilter(query);
  const page = query.cursor ? { $and: [filter, afterCursor(query.sort, query.cursor)] } : filter;
  const rows = await JobModel.find(page)
    .select('-searchText')
    .sort(SORTS[query.sort])
    .limit(query.limit + 1)
    .lean();
  const items = rows.slice(0, query.limit);
  const last = items[items.length - 1];

  const savedIds = viewerId
    ? new Set(
        (await SavedJobModel.find({ userId: viewerId, jobId: { $in: items.map((j) => j._id) } }).distinct('jobId')).map(
          String
        )
      )
    : null;

  return {
    items: (await withCompany(items)).map((j) => (savedIds ? { ...j, saved: savedIds.has(String(j._id)) } : j)),
    cursor:
      rows.length > query.limit
        ? encodeCursor(
            query.sort === 'recent' ? last.createdAt.toISOString() : (last.salaryMin ?? null),
            String(last._id)
          )
        : undefined
  };
}

const countBy = async (query: JobQueryInput, param: keyof JobQueryInput, field: string) =>
  JobModel.aggregate<{ _id: string; count: number }>([
    { $match: await buildJobFilter(query, param) },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } }
  ]);

/** Counts for the filter panel. Each facet ignores its own filter, so the other choices stay visible. */
export async function jobFacets(query: JobQueryInput) {
  const filter = await buildJobFilter(query);
  const open = await buildJobFilter({ ...query, remote: undefined, hybrid: undefined });
  const [byType, byLevel, byRegion, remote, hybrid, total] = await Promise.all([
    countBy(query, 'type', 'type'),
    countBy(query, 'experience', 'experienceLevel'),
    countBy(query, 'region', 'region'),
    JobModel.countDocuments({ $and: [open, { remote: true }] }),
    JobModel.countDocuments({ $and: [open, { hybrid: true }] }),
    JobModel.countDocuments(filter)
  ]);
  return { total, remote, hybrid, byType, byLevel, byRegion };
}
