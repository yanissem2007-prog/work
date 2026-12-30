import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import passport, { Strategy } from 'passport';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_ACCESS_SECRET = 'test-access-secret-0123456789';
  process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-0123456789';
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:1/placeholder';
  process.env.CORS_ORIGIN = 'http://localhost:3000,https://work.dz';
  process.env.GOOGLE_CLIENT_ID = 'google-client-id.test';
  process.env.GOOGLE_CLIENT_SECRET = 'google-client-secret';
  process.env.GITHUB_CLIENT_ID = 'github-client-id';
  process.env.GITHUB_CLIENT_SECRET = 'github-client-secret';
  process.env.OAUTH_CALLBACK_BASE = 'http://localhost:4000/api/v1/auth/oauth';
  process.env.OPENAI_API_KEY = '';
});

import jwt from 'jsonwebtoken';
import { useTestApp } from '../../test/harness';
import { UserModel } from './auth.model';
import { authService } from './auth.service';
import { initOAuth } from './auth.oauth';

const h = useTestApp();

type Verify = (at: string, rt: string, profile: unknown, done: (err: unknown, user?: any) => void) => Promise<void>;

/** The verify callback that the real provider strategy would invoke after the token exchange. */
function verifyOf(name: 'google' | 'github'): Verify {
  return (passport as any)._strategy(name)._verify;
}

function runVerify(name: 'google' | 'github', profile: unknown) {
  return new Promise<{ err: unknown; user: any }>((resolve) => {
    void verifyOf(name)('at', 'rt', profile, (err, user) => resolve({ err, user }));
  });
}

/** Stand-in strategy that skips the provider round trip and yields a fixed outcome. */
class FakeStrategy extends Strategy {
  constructor(
    public name: string,
    private outcome: () => Promise<any | null>
  ) {
    super();
  }
  authenticate() {
    this.outcome().then((u) => (u ? this.success(u) : this.fail()));
  }
}

const originals = new Map<string, unknown>();
function swapStrategy(name: 'google' | 'github', outcome: () => Promise<any | null>) {
  if (!originals.has(name)) originals.set(name, (passport as any)._strategy(name));
  passport.use(name, new FakeStrategy(name, outcome));
}

afterEach(() => {
  for (const [name, s] of originals) passport.use(name, s as Strategy);
  originals.clear();
});

describe('OAuth entry points', () => {
  it('initialises passport once and registers both providers', () => {
    expect(initOAuth()).toBe(initOAuth());
    expect((passport as any)._strategy('google')).toBeTruthy();
    expect((passport as any)._strategy('github')).toBeTruthy();
  });

  it('redirects to the Google consent screen', async () => {
    const res = await request(h.app).get('/api/v1/auth/oauth/google');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/accounts\.google\.com\//);
    expect(res.headers.location).toContain('client_id=google-client-id.test');
  });

  it('redirects to the GitHub authorize screen', async () => {
    const res = await request(h.app).get('/api/v1/auth/oauth/github');
    expect(res.status).toBe(302);
    expect(res.headers.location).toMatch(/^https:\/\/github\.com\/login\/oauth\/authorize/);
  });
});

describe('OAuth callbacks', () => {
  it('issues a session and hands the access token to the first web origin', async () => {
    swapStrategy('google', () =>
      authService.upsertFromOAuth({
        provider: 'google',
        providerId: 'g-1001',
        email: 'meriem@gmail.com',
        name: 'Meriem Khelifi'
      })
    );
    const res = await request(h.app).get('/api/v1/auth/oauth/google/callback?code=x');
    expect(res.status).toBe(302);
    const location = res.headers.location as string;
    expect(location.startsWith('http://localhost:3000/oauth/callback#token=')).toBe(true);

    const claims = jwt.verify(location.split('#token=')[1], 'test-access-secret-0123456789') as { role: string };
    expect(claims.role).toBe('student');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('work_rt=') && /HttpOnly/i.test(c))).toBe(true);
  });

  it('sends the browser to the failure page when the provider refuses', async () => {
    swapStrategy('github', async () => null);
    const res = await request(h.app).get('/api/v1/auth/oauth/github/callback?error=access_denied');
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe('http://localhost:3000/login?oauth=failed');
  });

  it('completes a GitHub callback', async () => {
    swapStrategy('github', () =>
      authService.upsertFromOAuth({
        provider: 'github',
        providerId: 'gh-7',
        email: 'karim@users.noreply.github.com',
        name: 'Karim Ziani',
        username: 'karimz'
      })
    );
    const res = await request(h.app).get('/api/v1/auth/oauth/github/callback?code=y');
    expect(res.status).toBe(302);
    expect(res.headers.location).toContain('#token=');
  });
});

describe('Google profile handling', () => {
  it('creates a verified, active student from a new Google profile', async () => {
    const { err, user } = await runVerify('google', {
      id: 'g-42',
      displayName: 'Imane Benali',
      emails: [{ value: 'imane.benali@gmail.com', verified: true }],
      photos: [{ value: 'https://lh3.googleusercontent.com/imane.png' }]
    });
    expect(err).toBeNull();
    expect(user.email).toBe('imane.benali@gmail.com');
    expect(user.emailVerified).toBe(true);
    expect(user.status).toBe('active');
    expect(user.avatar).toBe('https://lh3.googleusercontent.com/imane.png');
    expect(user.handle).toMatch(/^imane_benali_[0-9a-f]{4}$/);
    expect(user.passwordHash).toBeUndefined();
  });

  it('links Google to an existing password account and verifies it', async () => {
    const reg = await h.user('oran');
    const { user } = await runVerify('google', {
      id: 'g-99',
      displayName: 'Amine oran',
      emails: [{ value: 'uoran@work.dz', verified: true }]
    });
    expect(String(user._id)).toBe(reg.id);
    const stored = await UserModel.findById(reg.id).lean();
    expect(stored?.oauth?.google?.id).toBe('g-99');
    expect(stored?.emailVerified).toBe(true);
    expect(stored?.status).toBe('active');
    // The address was never confirmed, so its password may be someone else's.
    expect(stored?.passwordHash).toBeUndefined();
  });

  it('finds the user again by provider id even if the email changed', async () => {
    const first = await runVerify('google', {
      id: 'g-7',
      displayName: 'Sofiane',
      emails: [{ value: 'sofiane@gmail.com', verified: true }]
    });
    const second = await runVerify('google', {
      id: 'g-7',
      displayName: 'Sofiane',
      emails: [{ value: 'sofiane.new@gmail.com', verified: true }]
    });
    expect(String(second.user._id)).toBe(String(first.user._id));
    expect(await UserModel.countDocuments()).toBe(1);
  });

  it('fails when Google returns no email', async () => {
    const { err, user } = await runVerify('google', { id: 'g-0', displayName: 'Anonyme' });
    expect((err as Error).message).toBe('No verified email from Google');
    expect(user).toBeUndefined();
  });

  it('passes database errors to passport', async () => {
    const spy = vi.spyOn(authService, 'upsertFromOAuth').mockRejectedValueOnce(new Error('mongo down'));
    const { err } = await runVerify('google', {
      id: 'g-5',
      displayName: 'X',
      emails: [{ value: 'x@gmail.com', verified: true }]
    });
    expect((err as Error).message).toBe('mongo down');
    spy.mockRestore();
  });
});

describe('GitHub profile handling', () => {
  it('falls back to the noreply address and the username when GitHub hides them', async () => {
    const { user } = await runVerify('github', { id: '5150', username: 'Walid-Dz' });
    expect(user.email).toBe('5150+walid-dz@users.noreply.github.com');
    expect(user.name).toBe('Walid-Dz');
    expect(user.oauth.github.username).toBe('Walid-Dz');
    expect(user.handle).toMatch(/^walid_dz_[0-9a-f]{4}$/);
  });

  it('uses the public email and display name when present', async () => {
    const { user } = await runVerify('github', {
      id: '6060',
      username: 'rania',
      displayName: 'Rania Meziane',
      emails: [{ value: 'rania@outlook.dz', verified: true }],
      photos: [{ value: 'https://avatars.githubusercontent.com/u/6060' }]
    });
    expect(user.email).toBe('rania@outlook.dz');
    expect(user.name).toBe('Rania Meziane');
  });

  it('links GitHub to an already verified account without touching its status', async () => {
    const existing = await UserModel.create({
      email: 'hocine@work.dz',
      name: 'Hocine',
      handle: 'hocine',
      emailVerified: true,
      status: 'active'
    });
    const { user } = await runVerify('github', {
      id: '77',
      username: 'hocine',
      emails: [{ value: 'hocine@work.dz', verified: true }]
    });
    expect(String(user._id)).toBe(existing.id);
    expect(user.oauth.github.id).toBe('77');
  });

  it('passes errors to passport', async () => {
    const spy = vi.spyOn(authService, 'upsertFromOAuth').mockRejectedValueOnce(new Error('boom'));
    const { err } = await runVerify('github', { id: '1', username: 'z' });
    expect((err as Error).message).toBe('boom');
    spy.mockRestore();
  });
});

describe('protections', () => {
  const start = async (provider: 'google' | 'github') => {
    const res = await request(h.app).get(`/api/v1/auth/oauth/${provider}`);
    const cookie = (res.headers['set-cookie'] as unknown as string[])[0];
    return { cookie, state: new URL(res.headers.location).searchParams.get('state')! };
  };

  it.each(['google', 'github'] as const)('ties a %s sign-in to the browser that started it', async (provider) => {
    const { cookie, state } = await start(provider);
    expect(cookie).toMatch(/^work_oauth_state=.+HttpOnly/i);
    expect(cookie).toContain(state);

    const other = await request(h.app).get(`/api/v1/auth/oauth/${provider}/callback?code=x&state=${state}`);
    expect(other.headers.location).toBe('http://localhost:3000/login?oauth=failed');
    const forged = await request(h.app)
      .get(`/api/v1/auth/oauth/${provider}/callback?code=x&state=forged`)
      .set('Cookie', cookie);
    expect(forged.headers.location).toBe('http://localhost:3000/login?oauth=failed');
  });

  it('completes the whole exchange when the state matches', async () => {
    const strategy = (passport as any)._strategy('google');
    const exchange = vi
      .spyOn(strategy._oauth2, 'getOAuthAccessToken')
      .mockImplementation((...args: any[]) => args.at(-1)(null, 'at', 'rt', {}));
    const profile = vi
      .spyOn(strategy, 'userProfile')
      .mockImplementation((...args: any[]) =>
        args.at(-1)(null, { id: 'g-full', displayName: 'Lina', emails: [{ value: 'lina@gmail.com', verified: true }] })
      );
    const { cookie, state } = await start('google');
    const res = await request(h.app)
      .get(`/api/v1/auth/oauth/google/callback?code=x&state=${state}`)
      .set('Cookie', cookie);
    expect(res.headers.location).toContain('/oauth/callback#token=');
    expect(await UserModel.exists({ email: 'lina@gmail.com' })).toBeTruthy();
    exchange.mockRestore();
    profile.mockRestore();
  });

  it('does not open an existing account with an unconfirmed address', async () => {
    const victim = await h.user('victim');
    const { user } = await runVerify('github', {
      id: '666',
      username: 'mallory',
      emails: [{ value: 'uvictim@work.dz', verified: false, primary: true }]
    });
    expect(String(user._id)).not.toBe(victim.id);
    expect(user.email).toBe('666+mallory@users.noreply.github.com');
  });

  it('prefers the primary confirmed address', async () => {
    const { user } = await runVerify('github', {
      id: '8',
      username: 'aya',
      emails: [
        { value: 'old@x.dz', verified: true },
        { value: 'Main@x.dz', verified: true, primary: true }
      ]
    });
    expect(user.email).toBe('main@x.dz');
  });
});
