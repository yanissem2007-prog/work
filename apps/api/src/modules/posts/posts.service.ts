import mongoose from 'mongoose';
import { PostModel, type Post, type PostTopic } from './posts.model';
import { rank, type Reason } from './ranking';
import { ReactionModel, BookmarkModel, FollowModel, FriendshipModel } from './interactions.model';
import { UserModel } from '../auth/auth.model';
import { HttpError } from '../../middleware/error';

const {
  Types: { ObjectId }
} = mongoose;

export interface FeedQuery {
  /** ISO date for chronological lists, "o:<offset>" for ranked ones. */
  cursor?: string;
  limit?: number;
  authorId?: string;
  scope?: 'home' | 'foryou' | 'trending' | 'following' | 'user';
  topic?: PostTopic;
  userId?: string; // viewer
}

const authorSelect = 'handle name avatar headline role';

/** How many recent posts "For you" chooses from. */
const RANKING_POOL = 300;

type Filter = Record<string, unknown>;

/**
 * Posts this person may read: public ones, their own, and those their
 * connections share with connections only. Community posts live in communities.
 */
export async function readableBy(viewerId?: string): Promise<Filter> {
  if (!viewerId) return { deletedAt: null, visibility: 'public' };
  const links = await FriendshipModel.find({
    status: 'accepted',
    $or: [{ requesterId: viewerId }, { addresseeId: viewerId }]
  })
    .select('requesterId addresseeId')
    .lean();
  const friends = links.map((l) => (String(l.requesterId) === viewerId ? l.addresseeId : l.requesterId));
  return {
    deletedAt: null,
    $or: [
      { visibility: 'public' },
      { authorId: new ObjectId(viewerId), visibility: 'connections' },
      { authorId: { $in: friends }, visibility: 'connections' }
    ]
  };
}

const offsetOf = (cursor?: string) => {
  const n = Number(/^o:(\d+)$/.exec(cursor ?? '')?.[1] ?? 0);
  return Number.isSafeInteger(n) ? n : 0;
};

export interface HydratedPost {
  id: string;
  content?: string | null;
  media: Post['media'];
  tags: Post['tags'];
  topic?: Post['topic'];
  visibility: Post['visibility'];
  stats: Post['stats'];
  pinned: Post['pinned'];
  createdAt: Date;
  author: {
    id: string;
    handle?: string;
    name?: string;
    avatar?: string | null;
    headline?: string | null;
    role?: string;
  };
  repostOf?: HydratedPost;
  quote?: string | null;
  viewer: { liked: boolean; bookmarked: boolean };
}

export const postsService = {
  /** Throws 404 unless the viewer may read this post. */
  async assertExists(postId: string, viewerId?: string) {
    const found =
      mongoose.isValidObjectId(postId) && (await PostModel.exists({ _id: postId, ...(await readableBy(viewerId)) }));
    if (!found) throw new HttpError(404, 'NOT_FOUND', 'Post');
  },

  async create(
    authorId: string,
    input: {
      content: string;
      media?: { url: string; type: 'image' | 'video'; width?: number; height?: number }[];
      tags?: string[];
      topic?: PostTopic;
      visibility?: 'public' | 'connections' | 'community';
      communityId?: string;
      repostOf?: string;
      quote?: string;
    }
  ) {
    const post = await PostModel.create({ ...input, authorId });
    if (input.repostOf) {
      await PostModel.updateOne({ _id: input.repostOf }, { $inc: { 'stats.reposts': 1 } });
    }
    return this.hydrate([post.toObject()], authorId);
  },

  async delete(authorId: string, postId: string) {
    const r = await PostModel.findOneAndUpdate({ _id: postId, authorId }, { $set: { deletedAt: new Date() } });
    if (!r) throw new HttpError(404, 'NOT_FOUND', 'Post');
  },

  async feed(q: FeedQuery) {
    const limit = Math.min(50, Math.max(1, q.limit || 20));
    const filter: Filter = await readableBy(q.userId);
    if (q.topic) filter.topic = q.topic;
    if (q.scope === 'user' && q.authorId) filter.authorId = new ObjectId(q.authorId);
    if (q.scope === 'following' && q.userId) {
      const following = await FollowModel.find({ followerId: q.userId }).select('followingId').lean();
      filter.authorId = { $in: following.map((f) => f.followingId) };
    }
    if (q.scope === 'foryou' && q.userId) return this.forYou(filter, q.userId, limit, q.cursor);

    if (q.scope === 'trending') {
      // Scores do not follow dates, so this list pages by position.
      const offset = offsetOf(q.cursor);
      const docs = await PostModel.find(filter)
        .sort({ trendingScore: -1, createdAt: -1, _id: -1 })
        .skip(offset)
        .limit(limit + 1)
        .lean();
      return {
        items: await this.hydrate(docs.slice(0, limit), q.userId),
        nextCursor: docs.length > limit ? `o:${offset + limit}` : null
      };
    }

    const before = q.cursor ? new Date(q.cursor) : null;
    if (before && !Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };
    const docs = await PostModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();
    const hasMore = docs.length > limit;
    const slice = hasMore ? docs.slice(0, limit) : docs;
    const nextCursor = hasMore ? slice[slice.length - 1].createdAt?.toISOString() : null;

    const items = await this.hydrate(slice, q.userId);
    return { items, nextCursor };
  },

  /** Recent posts ordered for one reader (see ranking.ts). Each says why it is there. */
  async forYou(filter: Filter, userId: string, limit: number, cursor?: string) {
    const [me, follows, pool] = await Promise.all([
      UserModel.findById(userId).select('skills').lean(),
      FollowModel.find({ followerId: userId }).select('followingId').lean(),
      PostModel.find(filter).sort({ createdAt: -1 }).limit(RANKING_POOL).lean()
    ]);
    const reader = {
      following: new Set(follows.map((f) => String(f.followingId))),
      skills: (me?.skills ?? []).map((s) => s.toLowerCase())
    };
    const now = Date.now();
    const ranked = pool
      .map((post) => ({ post, ...rank(post, reader, now) }))
      .sort((a, b) => b.score - a.score || String(b.post._id).localeCompare(String(a.post._id)));
    const offset = offsetOf(cursor);
    const page = ranked.slice(offset, offset + limit);
    const reasons = new Map<string, Reason>(page.map((r) => [String(r.post._id), r.reason]));
    const items = await this.hydrate(
      page.map((r) => r.post),
      userId
    );
    return {
      items: items.map((item) => ({ ...item, reason: reasons.get(item.id) })),
      nextCursor: ranked.length > offset + limit ? `o:${offset + limit}` : null
    };
  },

  /**
   * Personalised recommendation: posts from people followed by people the viewer follows.
   * Falls back to top trending if cold start.
   */
  async recommend(userId: string, limit = 10) {
    const myFollows = await FollowModel.find({ followerId: userId }).select('followingId').lean();
    const myIds = myFollows.map((f) => String(f.followingId));

    let posts: Post[] = [];
    if (myIds.length) {
      const fof = await FollowModel.find({ followerId: { $in: myIds } })
        .select('followingId')
        .lean();
      const ids = [...new Set(fof.map((f) => String(f.followingId)))].filter(
        (id) => id !== userId && !myIds.includes(id)
      );
      posts = await PostModel.find({
        authorId: { $in: ids.map((i) => new ObjectId(i)) },
        deletedAt: null,
        visibility: 'public'
      })
        .sort({ trendingScore: -1, createdAt: -1 })
        .limit(limit)
        .lean();
    }

    if (!posts?.length) {
      posts = await PostModel.find({ deletedAt: null, visibility: 'public' })
        .sort({ trendingScore: -1, createdAt: -1 })
        .limit(limit)
        .lean();
    }
    return this.hydrate(posts, userId);
  },

  async toggleLike(postId: string, userId: string) {
    const existing = await ReactionModel.findOneAndDelete({ postId, userId });
    if (existing) {
      await PostModel.updateOne({ _id: postId }, { $inc: { 'stats.likes': -1 } });
      return { liked: false };
    }
    await ReactionModel.create({ postId, userId, type: 'like' });
    await PostModel.updateOne({ _id: postId }, { $inc: { 'stats.likes': 1, trendingScore: 1 } });
    return { liked: true };
  },

  async toggleBookmark(postId: string, userId: string) {
    const existing = await BookmarkModel.findOneAndDelete({ postId, userId });
    if (existing) {
      await PostModel.updateOne({ _id: postId }, { $inc: { 'stats.bookmarks': -1 } });
      return { bookmarked: false };
    }
    await BookmarkModel.create({ postId, userId });
    await PostModel.updateOne({ _id: postId }, { $inc: { 'stats.bookmarks': 1 } });
    return { bookmarked: true };
  },

  /** Reposted posts, as a reader sees them: with their author, and only if they may read them. */
  async originals(ids: unknown[], viewerId?: string): Promise<HydratedPost[]> {
    const docs = await PostModel.find({ _id: { $in: ids }, ...(await readableBy(viewerId)) }).lean();
    return this.hydrate(
      docs.map((d) => ({ ...d, repostOf: undefined })),
      viewerId
    );
  },

  async hydrate(posts: Post[], viewerId?: string): Promise<HydratedPost[]> {
    if (!posts.length) return [];
    const authorIds = [...new Set(posts.map((p) => String(p.authorId)))];
    const repostIds = posts.map((p) => p.repostOf).filter(Boolean);

    const [authors, reposts, myLikes, myBookmarks] = await Promise.all([
      UserModel.find({ _id: { $in: authorIds } })
        .select(authorSelect)
        .lean(),
      repostIds.length ? this.originals(repostIds, viewerId) : Promise.resolve([]),
      viewerId
        ? ReactionModel.find({ userId: viewerId, postId: { $in: posts.map((p) => p._id) } })
            .select('postId')
            .lean()
        : Promise.resolve([]),
      viewerId
        ? BookmarkModel.find({ userId: viewerId, postId: { $in: posts.map((p) => p._id) } })
            .select('postId')
            .lean()
        : Promise.resolve([])
    ]);

    const byAuthor = new Map(authors.map((a) => [String(a._id), a]));
    const byRepost = new Map(reposts.map((r) => [r.id, r]));
    const liked = new Set(myLikes.map((l) => String(l.postId)));
    const booked = new Set(myBookmarks.map((b) => String(b.postId)));

    return posts.map((p) => ({
      id: String(p._id),
      content: p.content,
      media: p.media,
      tags: p.tags,
      topic: p.topic,
      visibility: p.visibility,
      stats: p.stats,
      pinned: p.pinned,
      createdAt: p.createdAt,
      author: { id: String(p.authorId), ...byAuthor.get(String(p.authorId)) },
      repostOf: p.repostOf ? byRepost.get(String(p.repostOf)) : undefined,
      quote: p.quote,
      viewer: { liked: liked.has(String(p._id)), bookmarked: booked.has(String(p._id)) }
    }));
  }
};
