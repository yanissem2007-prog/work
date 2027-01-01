import { Schema, model } from 'mongoose';

/** The handful of key-value operations the app needs, named after their Redis commands. */
export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  /** Prefix lookup only: `refresh:<id>:*`. */
  keys(pattern: string): Promise<string[]>;
  /** Seconds left; -1 without expiry, -2 when the key does not exist. */
  ttl(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, ttlSeconds: number): Promise<number>;
  sadd(key: string, member: string): Promise<number>;
  srem(key: string, member: string): Promise<number>;
  flushall(): Promise<unknown>;
}

interface Entry {
  _id: string;
  value?: string | number;
  members?: string[];
  expiresAt?: Date;
}

const EntrySchema = new Schema<Entry>(
  {
    _id: { type: String, required: true },
    value: Schema.Types.Mixed,
    members: { type: [String], default: undefined },
    expiresAt: Date
  },
  { versionKey: false, collection: 'keyvalues' }
);
// MongoDB sweeps expired documents about once a minute; reads filter them out until then.
EntrySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const KeyValueModel = model<Entry>('KeyValue', EntrySchema);

const inSeconds = (seconds: number) => new Date(Date.now() + seconds * 1000);
const alive = (key: string) => ({
  _id: key,
  $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }]
});
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Redis stand-in kept in MongoDB, so sessions survive restarts without a second database. */
export const mongoStore: KeyValueStore = {
  async get(key) {
    const doc = await KeyValueModel.findOne(alive(key)).lean();
    return doc?.value === undefined ? null : String(doc.value);
  },
  async set(key, value, _mode, ttlSeconds) {
    await KeyValueModel.replaceOne(
      { _id: key },
      { _id: key, value, expiresAt: inSeconds(ttlSeconds) },
      { upsert: true }
    );
    return 'OK';
  },
  async del(...keys) {
    return (await KeyValueModel.deleteMany({ _id: { $in: keys } })).deletedCount;
  },
  async keys(pattern) {
    const prefix = pattern.replace(/\*$/, '');
    const docs = await KeyValueModel.find({
      _id: { $regex: `^${escapeRegex(prefix)}` },
      $or: [{ expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }]
    })
      .select('_id')
      .lean();
    return docs.map((d) => d._id);
  },
  async ttl(key) {
    const doc = await KeyValueModel.findOne(alive(key)).lean();
    if (!doc) return -2;
    return doc.expiresAt ? Math.ceil((doc.expiresAt.getTime() - Date.now()) / 1000) : -1;
  },
  async incr(key) {
    await KeyValueModel.deleteOne({ _id: key, expiresAt: { $lte: new Date() } });
    const doc = await KeyValueModel.findOneAndUpdate(
      { _id: key },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    return Number(doc?.value);
  },
  async expire(key, ttlSeconds) {
    return (await KeyValueModel.updateOne({ _id: key }, { $set: { expiresAt: inSeconds(ttlSeconds) } })).matchedCount;
  },
  async sadd(key, member) {
    const res = await KeyValueModel.updateOne({ _id: key }, { $addToSet: { members: member } }, { upsert: true });
    return res.modifiedCount + res.upsertedCount;
  },
  async srem(key, member) {
    return (await KeyValueModel.updateOne({ _id: key }, { $pull: { members: member } })).modifiedCount;
  },
  async flushall() {
    await KeyValueModel.deleteMany({});
    return 'OK';
  }
};
