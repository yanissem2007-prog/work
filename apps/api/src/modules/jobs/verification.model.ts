import { Schema, model } from 'mongoose';

/** An owner asking for the "verified" badge. A moderator checks the papers and decides. */
const VerificationSchema = new Schema(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Commercial register number (RC) and a professional contact: for moderators only. */
    registryNumber: { type: String, required: true },
    contact: { type: String, required: true },
    status: { type: String, enum: ['pending', 'approved', 'refused'], default: 'pending', index: true },
    reason: String,
    decidedBy: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);
// One open request per company.
VerificationSchema.index(
  { companyId: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending' }
);

export const VerificationModel = model('CompanyVerification', VerificationSchema);
