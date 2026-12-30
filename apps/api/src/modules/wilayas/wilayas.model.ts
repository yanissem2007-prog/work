import { Schema, model } from 'mongoose';

/** "Tell me when something opens there." One row per user and wilaya. */
const WatchSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    wilaya: { type: String, required: true }
  },
  { timestamps: true }
);
WatchSchema.index({ userId: 1, wilaya: 1 }, { unique: true });
WatchSchema.index({ wilaya: 1 });

export const WilayaWatchModel = model('WilayaWatch', WatchSchema);
