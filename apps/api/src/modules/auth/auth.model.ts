import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

export const ROLES = ['student', 'recruiter', 'company', 'university', 'admin', 'moderator'] as const;
export type Role = (typeof ROLES)[number];

const UserSchema = new Schema(
  {
    handle: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, index: true },
    passwordHash: { type: String },
    role: { type: String, enum: ROLES, default: 'student', index: true },

    avatar: String,
    headline: String,
    bio: String,
    location: String,
    skills: [String],

    // Role-specific
    companyName: String, // recruiter / company
    universityName: String, // university / student
    yearOfStudy: Number, // student

    // Personal plate, issued once (see modules/plates).
    plate: {
      type: new Schema(
        {
          serial: { type: Number, required: true },
          series: { type: String, required: true },
          wilaya: { type: String, required: true }
        },
        { _id: false }
      ),
      default: null
    },

    oauth: {
      google: { id: String, email: String },
      github: { id: String, username: String }
    },

    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: Date,

    lastLoginAt: Date,
    loginCount: { type: Number, default: 0 },

    status: { type: String, enum: ['active', 'suspended', 'pending'], default: 'pending' }
  },
  {
    timestamps: true,
    methods: {
      toPublic() {
        const { passwordHash: _passwordHash, oauth: _oauth, ...rest } = this.toObject();
        return { ...rest, id: String(rest._id) };
      }
    }
  }
);

UserSchema.index(
  { 'plate.wilaya': 1, 'plate.series': 1, 'plate.serial': 1 },
  { unique: true, partialFilterExpression: { 'plate.serial': { $exists: true } } }
);
UserSchema.index({ name: 'text', headline: 'text', skills: 'text', bio: 'text' });

export type UserDoc = InferSchemaType<typeof UserSchema> & { _id: string };
/** A user as returned by `.lean()`. */
export type LeanUser = InferSchemaType<typeof UserSchema> & { _id: Types.ObjectId };
export const UserModel = model('User', UserSchema);
