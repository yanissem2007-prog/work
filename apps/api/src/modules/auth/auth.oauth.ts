import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import {
  Strategy as GitHubStrategy,
  type Profile as GitHubProfile,
  type StrategyOptions as GitHubOptions
} from 'passport-github2';
import type { VerifyCallback } from 'passport-oauth2';
import { env, OAUTH_CALLBACK_BASE } from '../../config/env';
import { authService } from './auth.service';
import { CookieStateStore } from './oauth.state';

/** Emails as the providers return them; only a confirmed one proves who someone is. */
type ProviderEmail = { value: string; verified?: boolean | string; primary?: boolean };

const verifiedEmail = (emails: ProviderEmail[] | undefined) => {
  const confirmed = (emails ?? []).filter((e) => e.verified === true || e.verified === 'true');
  return (confirmed.find((e) => e.primary) ?? confirmed[0])?.value.toLowerCase();
};

let initialized = false;

export function initOAuth() {
  if (initialized) return passport;
  initialized = true;

  if (env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          callbackURL: `${OAUTH_CALLBACK_BASE}/google/callback`,
          scope: ['profile', 'email'],
          store: new CookieStateStore()
        },
        async (_at, _rt, profile, done) => {
          try {
            const email = verifiedEmail(profile.emails);
            if (!email) return done(new Error('No verified email from Google'));
            const user = await authService.upsertFromOAuth({
              provider: 'google',
              providerId: profile.id,
              email,
              name: profile.displayName,
              avatar: profile.photos?.[0]?.value
            });
            done(null, user);
          } catch (e) {
            done(e as Error);
          }
        }
      )
    );
  }

  if (env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET) {
    passport.use(
      new GitHubStrategy(
        {
          clientID: env.GITHUB_CLIENT_ID,
          clientSecret: env.GITHUB_CLIENT_SECRET,
          callbackURL: `${OAUTH_CALLBACK_BASE}/github/callback`,
          scope: ['user:email'],
          allRawEmails: true,
          store: new CookieStateStore()
          // The published types predate `allRawEmails` and `store`.
        } as GitHubOptions,
        async (_at: string, _rt: string, profile: GitHubProfile, done: VerifyCallback) => {
          try {
            // The id keeps this address unique: usernames can be given up and reused.
            const email =
              verifiedEmail(profile.emails as ProviderEmail[] | undefined) ??
              `${profile.id}+${profile.username}@users.noreply.github.com`.toLowerCase();
            const user = await authService.upsertFromOAuth({
              provider: 'github',
              providerId: profile.id,
              email,
              name: profile.displayName ?? profile.username,
              username: profile.username,
              avatar: profile.photos?.[0]?.value
            });
            done(null, user);
          } catch (e) {
            done(e as Error);
          }
        }
      )
    );
  }

  return passport;
}
