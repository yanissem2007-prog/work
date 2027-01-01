import { Schema, model } from 'mongoose';

/** A job search someone wants to hear about. `query` holds the same parameters as GET /jobs. */
const JobAlertSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    query: { type: Map, of: String, required: true },
    /** The query as one string: stops the same alert from being saved twice. */
    key: { type: String, required: true }
  },
  { timestamps: true }
);
JobAlertSchema.index({ userId: 1, key: 1 }, { unique: true });

export const JobAlertModel = model('JobAlert', JobAlertSchema);
