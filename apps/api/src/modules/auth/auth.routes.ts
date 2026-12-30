import { Router, type RequestHandler, type Response } from 'express';
import { authController } from './auth.controller';
import { authRequired } from '../../middleware/auth';
import { accountKey, limitPerMinute } from '../../middleware/rateLimit';
import { ok } from '../../utils/response';
import { asyncHandler } from '../../utils/asyncHandler';
import { initOAuth } from './auth.oauth';
import { authService } from './auth.service';
import { OAUTH_PROVIDERS, SITE_ORIGIN } from '../../config/env';
import { logger } from '../../config/logger';
import { otpRouter } from '../otp/otp.routes';
import { REFRESH_COOKIE, refreshCookieOpts } from '../../config/cookies';

// Guessing a password is limited per account; creating accounts, per address,
// loosely enough for a classroom signing up together.
const perAccount = limitPerMinute(5, accountKey);
const tight = limitPerMinute(20);
const normal = limitPerMinute(60);

export const authRouter = Router();
const passport = initOAuth();

// 2FA / OTP login mounted under /auth/otp/...
authRouter.use('/otp', otpRouter);

authRouter.post('/register', tight, asyncHandler(authController.register));
authRouter.post('/login', perAccount, asyncHandler(authController.login));
authRouter.post('/refresh', normal, asyncHandler(authController.refresh));
authRouter.post('/logout', normal, asyncHandler(authController.logout));
authRouter.get('/me', authRequired, asyncHandler(authController.me));

authRouter.post('/verify-email', tight, asyncHandler(authController.verifyEmail));
authRouter.post('/resend-verification', authRequired, tight, asyncHandler(authController.resendVerification));

authRouter.post('/forgot-password', perAccount, asyncHandler(authController.forgotPassword));
authRouter.post('/reset-password', perAccount, asyncHandler(authController.resetPassword));
authRouter.post('/change-password', authRequired, tight, asyncHandler(authController.changePassword));

// ─── OAuth ───
/** Which social sign-ins are configured, so the site only offers those. */
authRouter.get('/providers', (_req, res) => ok(res, OAUTH_PROVIDERS));

interface OAuthUser {
  id: string;
  role: string;
}

const isOAuthUser = (u: unknown): u is OAuthUser =>
  typeof u === 'object' &&
  u !== null &&
  typeof (u as Partial<OAuthUser>).id === 'string' &&
  typeof (u as Partial<OAuthUser>).role === 'string';

const oauthRedirect = async (res: Response, user: unknown) => {
  if (!isOAuthUser(user)) throw new Error('OAuth callback reached without an authenticated user');
  const { accessToken, refreshToken } = await authService.issueTokens(user.id, user.role);
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOpts);
  const target = `${SITE_ORIGIN}/oauth/callback#token=${accessToken}`;
  res.redirect(target);
};

type Provider = keyof typeof OAUTH_PROVIDERS;
const SCOPES: Record<Provider, string[]> = { google: ['profile', 'email'], github: ['user:email'] };

/** People follow these links in their browser, so every outcome ends on a page, never on JSON. */
const backToLogin = (res: Response, reason: 'failed' | 'unavailable') =>
  res.redirect(`${SITE_ORIGIN}/login?oauth=${reason}`);

const oauthCallback =
  (provider: Provider): RequestHandler =>
  (req, res, next) =>
    passport.authenticate(provider, { session: false }, (err: unknown, user: unknown) => {
      if (err) logger.error(err, `${provider} sign-in failed`);
      if (err || !user) return backToLogin(res, 'failed');
      return oauthRedirect(res, user).catch((e) => {
        logger.error(e, `${provider} session failed`);
        backToLogin(res, 'failed');
      });
    })(req, res, next);

for (const provider of Object.keys(OAUTH_PROVIDERS) as Provider[]) {
  if (OAUTH_PROVIDERS[provider]) {
    authRouter.get(
      `/oauth/${provider}`,
      normal,
      passport.authenticate(provider, { session: false, scope: SCOPES[provider] })
    );
    authRouter.get(`/oauth/${provider}/callback`, normal, oauthCallback(provider));
  } else {
    authRouter.get(`/oauth/${provider}`, (_req, res) => backToLogin(res, 'unavailable'));
  }
}
