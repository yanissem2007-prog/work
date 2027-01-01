import { z } from 'zod';
import { config as loadEnv } from 'dotenv';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Load .env from the first place it exists, regardless of the working dir
// the API was started from (root, apps/api, etc.).
for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
  path.resolve(__dirname, '../../../../.env'),
  path.resolve(__dirname, '../../.env')
]) {
  if (existsSync(candidate)) {
    loadEnv({ path: candidate });
    break;
  }
}

const Env = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  MONGODB_URI: z.string(),
  // Optional: without it (or if it stops answering) the app uses MongoDB instead.
  REDIS_URL: z.string().optional(),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  // Trimmed: these are pasted by hand and a stray space breaks sign-in.
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  GOOGLE_CLIENT_SECRET: z.string().trim().optional(),
  GITHUB_CLIENT_ID: z.string().trim().optional(),
  GITHUB_CLIENT_SECRET: z.string().trim().optional(),
  // Leave blank: the callback then goes through the website's own domain.
  OAUTH_CALLBACK_BASE: z.string().trim().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  // Override to use any OpenAI-compatible provider (Groq, OpenRouter, …).
  OPENAI_BASE_URL: z.string().optional(),
  // AI requests each member may make per day (UTC).
  AI_DAILY_LIMIT: z.coerce.number().int().min(1).default(60),
  // Error tracking. Leave blank → Sentry stays disabled (no-op).
  SENTRY_DSN: z.string().optional(),
  MAILTRAP_HOST: z.string().default('sandbox.smtp.mailtrap.io'),
  MAILTRAP_PORT: z.coerce.number().default(2525),
  MAILTRAP_USER: z.string().optional(),
  MAILTRAP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default('"WORK" <no-reply@work.app>'),
  // Resend API key (https://resend.com). Set it → verification & reset emails
  // are actually delivered in production. Leave blank → console preview only.
  RESEND_API_KEY: z.string().optional()
});

export const env = Env.parse(process.env);

/** Public address of the website (the first allowed origin). */
export const SITE_ORIGIN = env.CORS_ORIGIN.split(',')[0].trim().replace(/\/$/, '');

/**
 * Where Google and GitHub send people back. Through the website, which forwards
 * /api/v1 here, so the cookies set on the way are first-party.
 */
export const OAUTH_CALLBACK_BASE = env.OAUTH_CALLBACK_BASE || `${SITE_ORIGIN}/api/v1/auth/oauth`;

/** Social sign-ins that have both halves of their credentials. */
export const OAUTH_PROVIDERS = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET)
};
