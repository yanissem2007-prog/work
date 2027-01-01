import { Schema, model } from 'mongoose';

export const TEMPLATES = ['minimal', 'editorial', 'brutalist', 'mono', 'ats'] as const;
export type Template = (typeof TEMPLATES)[number];

export const SECTION_TYPES = [
  'personal',
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'languages',
  'links'
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const LANGUAGE_CODES = ['en', 'fr', 'ar'] as const;

const SectionSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: SECTION_TYPES, required: true },
    title: String,
    visible: { type: Boolean, default: true },
    items: { type: Schema.Types.Mixed, default: [] },
    content: String
  },
  { _id: false }
);

const CvSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'Untitled CV' },
    template: { type: String, enum: TEMPLATES, default: 'minimal' },
    accent: { type: String, default: '#5b3df5' },
    /** Language the CV is written in. Missing on older ones: they follow the reader's. */
    language: { type: String, enum: LANGUAGE_CODES },
    sections: { type: [SectionSchema], default: [] },
    publicSlug: { type: String, unique: true, sparse: true },
    pdfUrl: String,
    lastEditedAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);
CvSchema.index({ userId: 1, lastEditedAt: -1 });

export const CvModel = model('Cv', CvSchema);

/** What a CV looked like before a series of edits. */
const CvVersionSchema = new Schema(
  {
    cvId: { type: Schema.Types.ObjectId, ref: 'Cv', required: true },
    title: String,
    template: { type: String, enum: TEMPLATES },
    accent: String,
    language: { type: String, enum: LANGUAGE_CODES },
    sections: { type: [SectionSchema], default: [] }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
CvVersionSchema.index({ cvId: 1, createdAt: -1 });

export const CvVersionModel = model('CvVersion', CvVersionSchema);
