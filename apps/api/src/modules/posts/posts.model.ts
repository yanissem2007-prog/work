import { Schema, model, type InferSchemaType, type Types } from 'mongoose';

export const POST_TOPICS = ['career', 'technology', 'education', 'entrepreneurship'] as const;
export type PostTopic = (typeof POST_TOPICS)[number];

const PostSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // A plain repost carries no text of its own.
    content: {
      type: String,
      required: function (this: { repostOf?: unknown }) {
        return !this.repostOf;
      },
      maxlength: 4000
    },
    media: [{ url: String, type: { type: String, enum: ['image', 'video'] }, width: Number, height: Number }],
    tags: [String],
    topic: { type: String, enum: POST_TOPICS },
    mentions: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    visibility: { type: String, enum: ['public', 'connections', 'community'], default: 'public', index: true },
    communityId: { type: Schema.Types.ObjectId, ref: 'Community' },

    // Repost
    repostOf: { type: Schema.Types.ObjectId, ref: 'Post', index: true },
    quote: String,

    stats: {
      likes: { type: Number, default: 0 },
      comments: { type: Number, default: 0 },
      reposts: { type: Number, default: 0 },
      bookmarks: { type: Number, default: 0 },
      views: { type: Number, default: 0 }
    },

    trendingScore: { type: Number, default: 0, index: true },
    pinned: { type: Boolean, default: false },
    deletedAt: Date
  },
  { timestamps: true }
);

PostSchema.index({ createdAt: -1 });
PostSchema.index({ authorId: 1, createdAt: -1 });
PostSchema.index({ topic: 1, createdAt: -1 });
PostSchema.index({ content: 'text', tags: 'text' });

export type Post = InferSchemaType<typeof PostSchema> & { _id: Types.ObjectId };
export const PostModel = model('Post', PostSchema);
