import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { clientKey } from '../../middleware/rateLimit';
import { z } from 'zod';
import { authRequired } from '../../middleware/auth';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { env } from '../../config/env';
import { streamChat } from './services/ai.service';
import { runTool } from './tools';
import { studioRouter } from './studio.routes';
import { conversationRouter } from './conversations.routes';
import { aiAccess } from './access';
import { metered, usageSummary, usageToday } from './usage';
import { requirePermission } from '../../middleware/rbac';
import { ProfileModel } from '../users/profile.model';

// Per-user throttle on the AI endpoints. The model calls cost money / burn the
// free Groq quota, so one user must not be able to hammer them. Keyed by user
// id (authRequired runs first, so req.user is always set), bypassed under test.
const aiLimit = rateLimit({
  keyGenerator: clientKey,
  validate: { trustProxy: false, xForwardedForHeader: false },
  windowMs: 5 * 60_000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === 'test',
  message: {
    success: false,
    data: null,
    error: { code: 'RATE_LIMITED', message: 'Too many AI requests. Please slow down and try again shortly.' }
  }
});

const ChatDto = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(8000)
      })
    )
    .min(1)
    .max(40)
});

export const aiRouter = Router();

// ─── AI Studio: CV review, cover letter, interview practice ───
aiRouter.use('/studio', authRequired, aiLimit, studioRouter);
aiRouter.use('/conversations', authRequired, conversationRouter);

// ─── What the AI may use, and what it cost ───
aiRouter.get(
  '/settings',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await aiAccess(req.user!.sub)))
);

const SettingsDto = z.object({ readProfile: z.boolean(), saveChats: z.boolean() });

aiRouter.put(
  '/settings',
  authRequired,
  asyncHandler(async (req, res) => {
    const ai = SettingsDto.parse(req.body);
    await ProfileModel.updateOne({ userId: req.user!.sub }, { $set: { ai } }, { upsert: true });
    return ok(res, ai);
  })
);

aiRouter.get(
  '/usage',
  authRequired,
  asyncHandler(async (req, res) => ok(res, await usageToday(req.user!.sub)))
);

aiRouter.get(
  '/usage/summary',
  authRequired,
  requirePermission('post.moderate'),
  asyncHandler(async (_req, res) => ok(res, await usageSummary(14)))
);

/**
 * Streaming chat over Server-Sent Events.
 * Frame format: data: {"type":"delta"|"tool"|"done", ...}\n\n
 */
aiRouter.post(
  '/chat',
  authRequired,
  aiLimit,
  metered,
  asyncHandler(async (req, res) => {
    const { messages } = ChatDto.parse(req.body);
    const locale = (
      req.header('x-locale') ??
      req.header('accept-language')?.split(',')[0]?.slice(0, 2) ??
      'en'
    ).toLowerCase();
    await streamChat({ userId: req.user!.sub, messages, locale }, res);
  })
);

const CommandDto = z.object({
  name: z.enum(['recommendJobs', 'improveCvBullets', 'suggestSkills', 'interviewQuestion', 'getMyProfile']),
  args: z.record(z.unknown()).optional()
});

aiRouter.post(
  '/command',
  authRequired,
  aiLimit,
  asyncHandler(async (req, res) => {
    const { name, args } = CommandDto.parse(req.body);
    const result = await runTool(name, args ?? {}, { userId: req.user!.sub });
    return ok(res, result);
  })
);
