import type { InferSchemaType, Types } from 'mongoose';
import { CvModel, CvVersionModel } from './cv.model';

const MAX_VERSIONS = 20;
/** Autosave runs every second: edits this close together are one version. */
const SESSION_MS = 10 * 60_000;

type Cv = InferSchemaType<(typeof CvModel)['schema']> & { _id: Types.ObjectId };

const contentOf = ({ title, template, accent, language, sections }: Cv) => ({
  title,
  template,
  accent,
  language,
  sections
});

/** Keeps the CV as it is now, and forgets the oldest versions. */
export async function keepVersion(cv: Cv): Promise<void> {
  await CvVersionModel.create({ cvId: cv._id, ...contentOf(cv) });
  const old = await CvVersionModel.find({ cvId: cv._id }).sort({ createdAt: -1 }).skip(MAX_VERSIONS).select('_id');
  if (old.length) await CvVersionModel.deleteMany({ _id: { $in: old.map((v) => v._id) } });
}

/** Called before each autosave: one version per editing session. */
export async function keepVersionOnceInAWhile(cv: Cv): Promise<void> {
  const recent = await CvVersionModel.exists({ cvId: cv._id, createdAt: { $gt: new Date(Date.now() - SESSION_MS) } });
  if (!recent) await keepVersion(cv);
}

export const listVersions = (cvId: Types.ObjectId) =>
  CvVersionModel.find({ cvId }).sort({ createdAt: -1 }).select('title template createdAt').lean();

/** Puts an earlier version back. What it replaces becomes a version too, so this can be undone. */
export async function restoreVersion(cv: Cv, versionId: string) {
  const version = await CvVersionModel.findOne({ _id: versionId, cvId: cv._id }).lean();
  if (!version) return null;
  await keepVersion(cv);
  const { title, template, accent, language, sections } = version;
  return CvModel.findByIdAndUpdate(
    cv._id,
    {
      $set: { title, template, accent, sections, lastEditedAt: new Date(), ...(language && { language }) },
      ...(!language && { $unset: { language: 1 } })
    },
    { returnDocument: 'after' }
  ).lean();
}
