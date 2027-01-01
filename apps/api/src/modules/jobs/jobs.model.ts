import { Schema, model, type InferSchemaType } from 'mongoose';
import { fold, getWilaya, wilayaFromLocation } from '@work/types/wilayas';
import { normSkills } from './skills';

export const JOB_TYPES = ['full-time', 'part-time', 'internship', 'contract'] as const;
export const EXPERIENCE_LEVELS = ['intern', 'entry', 'mid', 'senior', 'staff', 'principal'] as const;
export const APPLICATION_STATUSES = ['submitted', 'reviewing', 'interview', 'offer', 'rejected', 'withdrawn'] as const;

const JobSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    recruiterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    type: { type: String, enum: JOB_TYPES, default: 'full-time', index: true },
    experienceLevel: { type: String, enum: EXPERIENCE_LEVELS, default: 'mid', index: true },
    remote: { type: Boolean, default: false, index: true },
    /** Some days on site. A job is on site, hybrid or remote, never two of them. */
    hybrid: { type: Boolean, default: false },
    location: String,
    // Derived by the save hook: wilaya code read from `location`, and the folded
    // text that search runs on.
    wilaya: { type: String, default: null },
    searchText: { type: String, select: false },
    // Set once, when people watching the wilaya were notified.
    announcedAt: Date,
    region: String, // e.g. "Centre", "Est", "Ouest", "Sud"
    salaryMin: { type: Number, index: true },
    salaryMax: Number,
    currency: { type: String, default: 'DZD' },
    skills: { type: [String], index: true },
    // Lowercased copy of `skills`, kept in sync by the hooks below. Matching
    // queries this one; `skills` keeps the recruiter's casing for display.
    skillsNorm: { type: [String], index: true, select: false },
    responsibilities: [String],
    benefits: [String],
    applyUrl: String,
    status: { type: String, enum: ['open', 'closed', 'draft'], default: 'open', index: true },
    applicantsCount: { type: Number, default: 0 },
    viewsCount: { type: Number, default: 0 },
    expiresAt: Date,
    embedding: { type: [Number], select: false }
  },
  { timestamps: true }
);
JobSchema.index({ title: 'text', description: 'text', skills: 'text' });
JobSchema.index({ createdAt: -1 });
JobSchema.index({ status: 1, createdAt: -1 });
JobSchema.index({ status: 1, wilaya: 1, createdAt: -1 });

type JobText = { title?: string | null; location?: string | null; remote?: boolean | null; skills?: string[] | null };

/** Everything computed from what the recruiter typed. */
function derive(job: JobText) {
  const wilaya = job.remote ? null : wilayaFromLocation(job.location);
  const place = wilaya ? getWilaya(wilaya) : undefined;
  const words = [job.title, ...(job.skills ?? []), job.location, place?.fr, place?.ar];
  return { wilaya, skillsNorm: normSkills(job.skills), searchText: fold(words.filter(Boolean).join(' ')) };
}

JobSchema.pre('save', function () {
  if (['title', 'skills', 'location', 'remote'].some((path) => this.isModified(path))) this.set(derive(this));
});

JobSchema.pre('insertMany', function (next, docs: Array<JobText & ReturnType<typeof derive>>) {
  for (const doc of docs) Object.assign(doc, derive(doc));
  next();
});

JobSchema.pre('findOneAndUpdate', function () {
  const update = this.getUpdate() as { $set?: { skills?: string[] } } | null;
  const skills = update?.$set?.skills;
  if (Array.isArray(skills)) this.set('skillsNorm', normSkills(skills));
});

export const INTERVIEW_MODES = ['online', 'onsite', 'phone'] as const;

const ApplicationSchema = new Schema(
  {
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    cvUrl: String,
    coverLetter: String,
    status: { type: String, enum: APPLICATION_STATUSES, default: 'submitted', index: true },
    timeline: [
      {
        status: { type: String, enum: APPLICATION_STATUSES },
        at: { type: Date, default: Date.now },
        note: String,
        byUserId: { type: Schema.Types.ObjectId, ref: 'User' }
      }
    ],
    withdrawnAt: Date,
    /** The recruiter's own mark, never sent to the candidate. */
    shortlisted: { type: Boolean, default: false },
    interview: {
      type: new Schema(
        {
          at: { type: Date, required: true },
          mode: { type: String, enum: INTERVIEW_MODES, required: true },
          /** Meeting link, address or phone number, depending on the mode. */
          place: { type: String, required: true },
          note: String
        },
        { _id: false }
      )
    }
  },
  { timestamps: true }
);
ApplicationSchema.index({ jobId: 1, userId: 1 }, { unique: true });
ApplicationSchema.index({ userId: 1, createdAt: -1 });

const SavedJobSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jobId: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true }
  },
  { timestamps: true }
);
SavedJobSchema.index({ userId: 1, jobId: 1 }, { unique: true });

export type Job = InferSchemaType<typeof JobSchema> & { _id: import('mongoose').Types.ObjectId };
export const JobModel = model('Job', JobSchema);
export const ApplicationModel = model('Application', ApplicationSchema);
export const SavedJobModel = model('SavedJob', SavedJobSchema);
