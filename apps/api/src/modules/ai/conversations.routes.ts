import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../../middleware/error';
import { asyncHandler } from '../../utils/asyncHandler';
import { created, ok } from '../../utils/response';
import { aiAccess } from './access';
import { ConversationModel } from './conversations.model';

const MAX_CONVERSATIONS = 50;
const TITLE_LENGTH = 80;

/** A member's own conversations with the coach. Mounted under /ai, behind sign-in. */
export const conversationRouter = Router();

const MessagesDto = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().trim().min(1).max(20_000),
        scripted: z.boolean().optional()
      })
    )
    .min(1)
    .max(200)
});

async function assertSaving(userId: string) {
  if (!(await aiAccess(userId)).saveChats) throw new HttpError(403, 'NOT_SAVED', 'Saving conversations is turned off');
}

conversationRouter.get(
  '/',
  asyncHandler(async (req, res) =>
    ok(
      res,
      await ConversationModel.find({ userId: req.user!.sub }).sort({ updatedAt: -1 }).select('title updatedAt').lean()
    )
  )
);

conversationRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const found = await ConversationModel.findOne({ _id: req.params.id, userId: req.user!.sub }).lean();
    if (!found) throw new HttpError(404, 'NOT_FOUND', 'Conversation');
    return ok(res, found);
  })
);

conversationRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user!.sub;
    const { messages } = MessagesDto.parse(req.body);
    await assertSaving(userId);
    const { _id } = await ConversationModel.create({
      userId,
      title: messages[0].content.replace(/\s+/g, ' ').slice(0, TITLE_LENGTH),
      messages
    });
    const old = await ConversationModel.find({ userId }).sort({ updatedAt: -1 }).skip(MAX_CONVERSATIONS).select('_id');
    if (old.length) await ConversationModel.deleteMany({ _id: { $in: old.map((c) => c._id) } });
    return created(res, { _id });
  })
);

conversationRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const { messages } = MessagesDto.parse(req.body);
    await assertSaving(req.user!.sub);
    const { matchedCount } = await ConversationModel.updateOne(
      { _id: req.params.id, userId: req.user!.sub },
      { $set: { messages } }
    );
    if (!matchedCount) throw new HttpError(404, 'NOT_FOUND', 'Conversation');
    return ok(res, { _id: req.params.id });
  })
);

conversationRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    await ConversationModel.deleteOne({ _id: req.params.id, userId: req.user!.sub });
    return ok(res, { deleted: true });
  })
);

conversationRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    const { deletedCount } = await ConversationModel.deleteMany({ userId: req.user!.sub });
    return ok(res, { deleted: deletedCount });
  })
);
