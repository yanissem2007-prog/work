import { Schema, model } from 'mongoose';

export const REPORT_KINDS = ['post', 'comment', 'user', 'job'] as const;
export const REPORT_REASONS = ['spam', 'harassment', 'false-information', 'scam', 'other'] as const;

const ReportSchema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: REPORT_KINDS, required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, maxlength: 1000 },
    status: { type: String, enum: ['open', 'dismissed', 'removed'], default: 'open' },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);
// One report per person and item, however many times they click.
ReportSchema.index({ reporterId: 1, kind: 1, targetId: 1 }, { unique: true });
ReportSchema.index({ status: 1, createdAt: -1 });

export const ReportModel = model('Report', ReportSchema);
