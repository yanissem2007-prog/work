import { Router } from 'express';
import { z } from 'zod';
import { webUrl } from '../../utils/webUrl';
import mongoose from 'mongoose';
import { authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok, created } from '../../utils/response';
import { HttpError } from '../../middleware/error';
import { postsService, readableBy } from './posts.service';
import { commentsRouter } from './comments.routes';
import { BookmarkModel } from './interactions.model';
import { POST_TOPICS, PostModel } from './posts.model';
import { getIO } from '../../sockets/registry';
import { awardXp } from '../gamification/xp.service';
import { notify } from '../notifications/notify.service';

const CreateDto = z.object({
  content: z.string().min(1).max(4000),
  media: z
    .array(
      z.object({
        url: webUrl,
        type: z.enum(['image', 'video']),
        width: z.number().optional(),
        height: z.number().optional()
      })
    )
    .max(4)
    .optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).optional(),
  topic: z.enum(POST_TOPICS).optional(),
  visibility: z.enum(['public', 'connections']).optional()
});

const FeedDto = z.object({
  scope: z.enum(['home', 'foryou', 'trending', 'following']).default('home'),
  topic: z.enum(POST_TOPICS).optional(),
  cursor: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional()
});

/** Tells open feeds that something new can be loaded. Carries no content: everyone receives it. */
const announce = (post?: { id: string; visibility?: string | null }) => {
  if (post?.visibility === 'public') getIO()?.emit('post:new', { id: post.id });
};

export const postRouter = Router();

postRouter.use('/:postId/comments', commentsRouter);

/** Most used tags of the last 30 days, public posts only. */
postRouter.get(
  '/tags',
  authRequired,
  asyncHandler(async (_req, res) => {
    const since = new Date(Date.now() - 30 * 24 * 3600_000);
    const rows = await PostModel.aggregate<{ _id: string; count: number }>([
      { $match: { visibility: 'public', deletedAt: null, createdAt: { $gte: since } } },
      { $unwind: '$tags' },
      { $group: { _id: { $toLower: '$tags' }, count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 6 }
    ]);
    return ok(
      res,
      rows.map((r) => ({ tag: r._id, count: r.count }))
    );
  })
);

postRouter.get(
  '/feed',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = await postsService.feed({ ...FeedDto.parse(req.query), userId: req.user!.sub });
    return ok(res, result.items, { cursor: result.nextCursor ?? undefined });
  })
);

postRouter.get(
  '/trending',
  authRequired,
  asyncHandler(async (req, res) => {
    const result = await postsService.feed({ scope: 'trending', userId: req.user!.sub, limit: 10 });
    return ok(res, result.items);
  })
);

postRouter.get(
  '/recommended',
  authRequired,
  asyncHandler(async (req, res) => {
    const items = await postsService.recommend(req.user!.sub);
    return ok(res, items);
  })
);

postRouter.get(
  '/bookmarks',
  authRequired,
  asyncHandler(async (req, res) => {
    const marks = await BookmarkModel.find({ userId: req.user!.sub }).sort({ createdAt: -1 }).lean();
    const posts = await PostModel.find({
      _id: { $in: marks.map((m) => m.postId) },
      ...(await readableBy(req.user!.sub))
    }).lean();
    return ok(res, await postsService.hydrate(posts, req.user!.sub));
  })
);

postRouter.get(
  '/user/:handle',
  authRequired,
  asyncHandler(async (req, res) => {
    const { UserModel } = await import('../auth/auth.model');
    const u = await UserModel.findOne({ handle: req.params.handle }).select('_id').lean();
    if (!u) return ok(res, []);
    const result = await postsService.feed({ scope: 'user', authorId: String(u._id), userId: req.user!.sub });
    return ok(res, result.items, { cursor: result.nextCursor ?? undefined });
  })
);

// Single post permalink (must stay after the literal GET routes above so
// '/feed', '/trending', etc. are matched before the dynamic ':id').
postRouter.get(
  '/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'NOT_FOUND', 'Post');
    const post = await PostModel.findOne({ _id: id, ...(await readableBy(req.user!.sub)) }).lean();
    if (!post) throw new HttpError(404, 'NOT_FOUND', 'Post');
    void PostModel.updateOne({ _id: id }, { $inc: { 'stats.views': 1 } }).catch(() => {});
    const [hydrated] = await postsService.hydrate([post], req.user!.sub);
    return ok(res, hydrated);
  })
);

postRouter.post(
  '/',
  authRequired,
  asyncHandler(async (req, res) => {
    const data = CreateDto.parse(req.body);
    const [post] = await postsService.create(req.user!.sub, data);
    announce(post);
    void awardXp(req.user!.sub, 'post.create');
    return created(res, post);
  })
);

postRouter.delete(
  '/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    await postsService.delete(req.user!.sub, req.params.id);
    getIO()?.emit('post:deleted', { id: req.params.id });
    return ok(res, { ok: true });
  })
);

postRouter.post(
  '/:id/like',
  authRequired,
  asyncHandler(async (req, res) => {
    await postsService.assertExists(req.params.id, req.user!.sub);
    const r = await postsService.toggleLike(req.params.id, req.user!.sub);
    getIO()?.emit('post:reaction', { postId: req.params.id, liked: r.liked, userId: req.user!.sub });
    if (r.liked) {
      const post = await PostModel.findById(req.params.id).select('authorId content').lean();
      if (post && String(post.authorId) !== req.user!.sub) {
        void notify({
          userId: String(post.authorId),
          type: 'like',
          actorId: req.user!.sub,
          target: { kind: 'post', id: req.params.id },
          title: 'liked your post',
          body: (post.content ?? '').slice(0, 80),
          href: `/p/${req.params.id}`
        });
      }
    }
    return ok(res, r);
  })
);

postRouter.post(
  '/:id/bookmark',
  authRequired,
  asyncHandler(async (req, res) => {
    await postsService.assertExists(req.params.id, req.user!.sub);
    const r = await postsService.toggleBookmark(req.params.id, req.user!.sub);
    return ok(res, r);
  })
);

postRouter.post(
  '/:id/repost',
  authRequired,
  asyncHandler(async (req, res) => {
    const quote = z.string().max(1000).optional().parse(req.body?.quote);
    await postsService.assertExists(req.params.id, req.user!.sub);
    // Reposting something shared with connections would show it to everyone.
    if (!(await PostModel.exists({ _id: req.params.id, visibility: 'public' }))) {
      throw new HttpError(403, 'FORBIDDEN', 'This post was shared with connections only');
    }
    const [post] = await postsService.create(req.user!.sub, {
      content: quote ?? '',
      repostOf: req.params.id,
      quote
    });
    announce(post);
    return created(res, post);
  })
);
