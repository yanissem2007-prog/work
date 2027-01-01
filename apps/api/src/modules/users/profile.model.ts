import { Schema, model } from 'mongoose';

export const LANGUAGE_LEVELS = ['basic', 'intermediate', 'fluent', 'native'] as const;

const ExperienceSchema = new Schema(
  {
    company: String,
    role: String,
    start: Date,
    end: Date,
    current: Boolean,
    description: String,
    location: String
  },
  { _id: true }
);

const EducationSchema = new Schema(
  {
    school: String,
    degree: String,
    field: String,
    start: Date,
    end: Date,
    description: String
  },
  { _id: true }
);

const PortfolioItemSchema = new Schema(
  {
    title: String,
    url: String,
    image: String,
    description: String
  },
  { _id: true }
);

const ProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    cover: String,
    pronouns: String,
    experience: [ExperienceSchema],
    education: [EducationSchema],
    portfolio: [PortfolioItemSchema],
    languages: [{ _id: false, name: String, level: { type: String, enum: LANGUAGE_LEVELS } }],
    certifications: [{ _id: false, name: String, issuer: String, year: Number, url: String }],
    /** Who may open the profile: anyone, or signed-in members only. */
    visibility: { type: String, enum: ['public', 'members'], default: 'public' },
    cvId: { type: Schema.Types.ObjectId, ref: 'Cv' },
    socials: {
      twitter: String,
      github: String,
      linkedin: String,
      website: String,
      dribbble: String
    },
    /** What the member looks for. Only they see it: a salary floor weakens their hand. */
    preferences: {
      remote: { type: Boolean, default: false },
      wilayas: [String],
      salaryMin: Number
    },
    /** What the member lets the AI do. */
    ai: {
      readProfile: { type: Boolean, default: true },
      saveChats: { type: Boolean, default: true }
    },
    openToWork: { type: Boolean, default: false },
    hiring: { type: Boolean, default: false }
  },
  { timestamps: true }
);

export const ProfileModel = model('Profile', ProfileSchema);
