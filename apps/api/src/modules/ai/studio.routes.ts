import { Router } from 'express';
import { z } from 'zod';
import { isValidObjectId } from 'mongoose';
import { asyncHandler } from '../../utils/asyncHandler';
import { ok } from '../../utils/response';
import { LANGUAGES, type Language } from './services/generate';
import { isAIEnabled } from './services/openai';
import { analyzeJob, skillGap } from './skills.service';
import { metered } from './usage';
import {
  INTERVIEW_KINDS,
  INTERVIEW_LEVELS,
  TONES,
  analyzeCv,
  interviewQuestions,
  reviewAnswer,
  writeCoverLetter
} from './studio.service';

/** Mounted under /ai, behind sign-in and the AI rate limit. */
export const studioRouter = Router();

const language = z.enum(Object.keys(LANGUAGES) as [Language, ...Language[]]).default('en');
const role = z.string().trim().min(2).max(120);

/** Lets the site say so up front when no model is configured. */
studioRouter.get('/status', (_req, res) => ok(res, { enabled: isAIEnabled() }));

const AnalysisDto = z.object({
  text: z.string().trim().min(120, 'This CV is too short to review').max(20_000),
  targetRole: role.optional(),
  language
});
studioRouter.post(
  '/cv-analysis',
  metered,
  asyncHandler(async (req, res) => ok(res, await analyzeCv(AnalysisDto.parse(req.body))))
);

const LetterDto = z.object({
  jobId: z.string().refine((id) => isValidObjectId(id), 'Invalid job'),
  tone: z.enum(TONES).default('formal'),
  notes: z.string().trim().max(1000).optional(),
  language
});
studioRouter.post(
  '/cover-letter',
  metered,
  asyncHandler(async (req, res) =>
    ok(res, await writeCoverLetter({ ...LetterDto.parse(req.body), userId: req.user!.sub }))
  )
);

const QuestionsDto = z.object({
  role,
  kind: z.enum(INTERVIEW_KINDS).default('mixed'),
  level: z.enum(INTERVIEW_LEVELS).default('entry'),
  count: z.number().int().min(3).max(8).default(5),
  language
});
studioRouter.post(
  '/interview/questions',
  metered,
  asyncHandler(async (req, res) => ok(res, await interviewQuestions(QuestionsDto.parse(req.body))))
);

const AnswerDto = z.object({
  role,
  question: z.string().trim().min(5).max(1000),
  answer: z.string().trim().min(10).max(5000),
  language
});
studioRouter.post(
  '/interview/feedback',
  metered,
  asyncHandler(async (req, res) => ok(res, await reviewAnswer(AnswerDto.parse(req.body))))
);

const SkillGapDto = z.object({ role, language });
studioRouter.post(
  '/skill-gap',
  metered,
  asyncHandler(async (req, res) => ok(res, await skillGap({ ...SkillGapDto.parse(req.body), userId: req.user!.sub })))
);

const JobTextDto = z.object({
  text: z.string().trim().min(120, 'This job description is too short').max(15_000),
  language
});
studioRouter.post(
  '/job-analysis',
  metered,
  asyncHandler(async (req, res) => ok(res, await analyzeJob({ ...JobTextDto.parse(req.body), userId: req.user!.sub })))
);
