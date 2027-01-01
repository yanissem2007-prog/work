import { Schema, model } from 'mongoose';

/** What one member used of the AI in one day. Counts only: never what was written. */
const AiUsageSchema = new Schema({
  /** Missing for calls nobody signed in for, such as a visitor's search. */
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  /** UTC day, YYYY-MM-DD. */
  day: { type: String, required: true },
  requests: { type: Number, default: 0 },
  tokensIn: { type: Number, default: 0 },
  tokensOut: { type: Number, default: 0 }
});
AiUsageSchema.index({ userId: 1, day: 1 }, { unique: true });
AiUsageSchema.index({ day: 1 });

export const AiUsageModel = model('AiUsage', AiUsageSchema);
