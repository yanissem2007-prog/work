import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { MembershipModel } from './communities.model';

const h = useTestApp();
const base = '/api/v1/communities';

type Channel = { _id: string; slug: string; name: string; type: string; readOnlyFor: string[] };

async function createCommunity(token: string, slug = 'frontend-dz', extra: Record<string, unknown> = {}) {
  const res = await request(h.app)
    .post(base)
    .set(h.auth(token))
    .send({ slug, name: 'Frontend DZ', description: 'React, Vue et Svelte en Algérie', tags: ['react'], ...extra });
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; slug: string; channels: Channel[] };
}

async function join(token: string, slug = 'frontend-dz', code?: string) {
  return request(h.app).post(`${base}/${slug}/join`).set(h.auth(token)).send({ code });
}

async function setRole(ownerToken: string, userId: string, role: string, slug = 'frontend-dz') {
  const res = await request(h.app)
    .patch(`${base}/${slug}/members/${userId}/role`)
    .set(h.auth(ownerToken))
    .send({ role });
  expect(res.status).toBe(200);
}

/** Owner Amine plus a plain member Sara in frontend-dz. */
async function setup() {
  const owner = await h.user('owner', { name: 'Amine Benali' });
  const member = await h.user('member', { name: 'Sara Haddad' });
  const c = await createCommunity(owner.token);
  expect((await join(member.token)).status).toBe(201);
  const general = c.channels.find((ch) => ch.slug === 'general')!;
  const welcome = c.channels.find((ch) => ch.slug === 'welcome')!;
  return { owner, member, c, general, welcome };
}

describe('auth', () => {
  it('rejects anonymous requests with 401', async () => {
    expect((await request(h.app).get(base)).status).toBe(401);
    expect((await request(h.app).post(base).send({ slug: 'x-dz', name: 'X' })).status).toBe(401);
  });
});

describe('create / discover', () => {
  it('creates a community with default channels and an owner membership', async () => {
    const owner = await h.user('a');
    const c = await createCommunity(owner.token);
    expect(c.channels.map((ch) => ch.slug)).toEqual(['welcome', 'general', 'resources']);
    expect(c.channels[0].readOnlyFor).toEqual(['member']);

    const mine = await request(h.app).get(`${base}/mine`).set(h.auth(owner.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0]).toMatchObject({ slug: 'frontend-dz', role: 'owner' });
  });

  it('validates the payload and rejects duplicate slugs', async () => {
    const owner = await h.user('a');
    const bad = await request(h.app).post(base).set(h.auth(owner.token)).send({ slug: 'Bad Slug!', name: 'X' });
    expect(bad.status).toBe(400);
    await createCommunity(owner.token);
    const dup = await request(h.app).post(base).set(h.auth(owner.token)).send({ slug: 'frontend-dz', name: 'Again' });
    expect(dup.status).toBe(409);
  });

  it('lists only public communities and supports text search', async () => {
    const owner = await h.user('a');
    await createCommunity(owner.token, 'frontend-dz');
    await createCommunity(owner.token, 'devops-oran', { name: 'DevOps Oran', description: 'Kubernetes à Oran' });
    await createCommunity(owner.token, 'secret-club', { name: 'Secret', visibility: 'private' });

    const all = await request(h.app).get(base).set(h.auth(owner.token));
    expect(all.body.data.map((c: { slug: string }) => c.slug).sort()).toEqual(['devops-oran', 'frontend-dz']);

    const found = await request(h.app).get(`${base}?q=kubernetes`).set(h.auth(owner.token));
    expect(found.body.data.map((c: { slug: string }) => c.slug)).toEqual(['devops-oran']);
  });

  it('returns detail with the viewer role and 404 for unknown slugs', async () => {
    const { member } = await setup();
    const res = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(member.token));
    expect(res.status).toBe(200);
    expect(res.body.data.viewer).toMatchObject({ role: 'member', banned: false });
    expect((await request(h.app).get(`${base}/nope-dz`).set(h.auth(member.token))).status).toBe(404);
  });
});

describe('PATCH /:slug', () => {
  it('lets the owner edit but forbids members and outsiders', async () => {
    const { owner, member } = await setup();
    const outsider = await h.user('out');

    const okRes = await request(h.app)
      .patch(`${base}/frontend-dz`)
      .set(h.auth(owner.token))
      .send({ description: 'Communauté des devs front à Alger', rules: [{ title: 'Respect', body: 'Soyez polis' }] });
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.description).toBe('Communauté des devs front à Alger');

    const asMember = await request(h.app).patch(`${base}/frontend-dz`).set(h.auth(member.token)).send({ name: 'Hack' });
    expect(asMember.status).toBe(403);
    const asOutsider = await request(h.app)
      .patch(`${base}/frontend-dz`)
      .set(h.auth(outsider.token))
      .send({ name: 'Hack' });
    expect(asOutsider.status).toBe(403);
    expect(asOutsider.body.error.code).toBe('NOT_MEMBER');
  });

  it('rejects invalid fields and unknown communities', async () => {
    const { owner } = await setup();
    const bad = await request(h.app).patch(`${base}/frontend-dz`).set(h.auth(owner.token)).send({ icon: 'not-a-url' });
    expect(bad.status).toBe(400);
    expect((await request(h.app).patch(`${base}/nope-dz`).set(h.auth(owner.token)).send({})).status).toBe(404);
  });
});

describe('join / leave', () => {
  it('increments and decrements the member count, and join is idempotent', async () => {
    const { member } = await setup();
    const again = await join(member.token);
    expect(again.status).toBe(200);

    let detail = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(member.token));
    expect(detail.body.data.membersCount).toBe(2);

    expect((await request(h.app).post(`${base}/frontend-dz/leave`).set(h.auth(member.token))).status).toBe(200);
    detail = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(member.token));
    expect(detail.body.data.membersCount).toBe(1);
  });

  it('blocks private communities, banned users, owner leaving and unknown slugs', async () => {
    const { owner, member } = await setup();
    await createCommunity(owner.token, 'secret-club', { visibility: 'private' });
    expect((await join(member.token, 'secret-club')).status).toBe(403);
    expect((await join(member.token, 'nope-dz')).status).toBe(404);

    const leave = await request(h.app).post(`${base}/frontend-dz/leave`).set(h.auth(owner.token));
    expect(leave.status).toBe(400);
    expect((await request(h.app).post(`${base}/nope-dz/leave`).set(h.auth(owner.token))).status).toBe(404);

    await request(h.app).post(`${base}/frontend-dz/members/${member.id}/ban`).set(h.auth(owner.token)).send({});
    const rejoin = await join(member.token);
    expect(rejoin.status).toBe(403);
    expect(rejoin.body.error.code).toBe('BANNED');
  });
});

describe('invites, categories and counts', () => {
  it('lets people into a private community only with its invite link', async () => {
    const { owner, member } = await setup();
    await createCommunity(owner.token, 'secret-club', { visibility: 'private' });
    const invite = () => request(h.app).post(`${base}/secret-club/invite`);
    expect((await invite().set(h.auth(member.token))).status).toBe(403);
    const { code } = (await invite().set(h.auth(owner.token))).body.data;
    expect((await invite().set(h.auth(owner.token))).body.data.code).toBe(code);

    const members = () => request(h.app).get(`${base}/secret-club/members`).set(h.auth(member.token));
    expect((await members()).status).toBe(403);
    expect((await join(member.token, 'secret-club', 'wrong')).status).toBe(403);
    expect((await join(member.token, 'secret-club', code)).status).toBe(201);
    expect((await members()).body.data).toHaveLength(2);

    const detail = await request(h.app).get(`${base}/secret-club`).set(h.auth(member.token));
    expect(detail.body.data.inviteCode).toBeUndefined();
  });

  it('filters by category and says which communities the reader joined', async () => {
    const { owner, member } = await setup();
    await createCommunity(owner.token, 'design-dz', { category: 'design' });
    const list = (query: object) => request(h.app).get(base).query(query).set(h.auth(member.token));
    expect((await list({ category: 'design' })).body.data.map((c: any) => c.slug)).toEqual(['design-dz']);
    const joined = Object.fromEntries((await list({})).body.data.map((c: any) => [c.slug, c.joined]));
    expect(joined).toEqual({ 'frontend-dz': true, 'design-dz': false });
  });

  it('counts a banned member out once', async () => {
    const { owner, member } = await setup();
    const ban = () =>
      request(h.app).post(`${base}/frontend-dz/members/${member.id}/ban`).set(h.auth(owner.token)).send({});
    await ban();
    await ban();
    const detail = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(owner.token));
    expect(detail.body.data.membersCount).toBe(1);
  });
});

describe('members & moderation', () => {
  it('lists members with user profiles', async () => {
    const { member } = await setup();
    const res = await request(h.app).get(`${base}/frontend-dz/members`).set(h.auth(member.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((m: { user: { name: string } }) => m.user.name).sort()).toEqual([
      'Amine Benali',
      'Sara Haddad'
    ]);
    expect((await request(h.app).get(`${base}/nope-dz/members`).set(h.auth(member.token))).status).toBe(404);
  });

  it('only the owner changes roles; owner role cannot be granted or taken away', async () => {
    const { owner, member } = await setup();
    await setRole(owner.token, member.id, 'admin');

    const byAdmin = await request(h.app)
      .patch(`${base}/frontend-dz/members/${owner.id}/role`)
      .set(h.auth(member.token))
      .send({ role: 'member' });
    expect(byAdmin.status).toBe(403);

    const grantOwner = await request(h.app)
      .patch(`${base}/frontend-dz/members/${member.id}/role`)
      .set(h.auth(owner.token))
      .send({ role: 'owner' });
    expect(grantOwner.status).toBe(400);

    const demoteOwner = await request(h.app)
      .patch(`${base}/frontend-dz/members/${owner.id}/role`)
      .set(h.auth(owner.token))
      .send({ role: 'member' });
    expect(demoteOwner.status).toBe(403);
    expect(await MembershipModel.findOne({ userId: owner.id }).lean()).toMatchObject({ role: 'owner' });

    const badRole = await request(h.app)
      .patch(`${base}/frontend-dz/members/${member.id}/role`)
      .set(h.auth(owner.token))
      .send({ role: 'king' });
    expect(badRole.status).toBe(400);

    const ghost = await h.user('ghost');
    const missing = await request(h.app)
      .patch(`${base}/frontend-dz/members/${ghost.id}/role`)
      .set(h.auth(owner.token))
      .send({ role: 'admin' });
    expect(missing.status).toBe(404);
  });

  it('kicks only lower-ranked members', async () => {
    const { owner, member } = await setup();
    const yacine = await h.user('yacine', { name: 'Yacine Meziane' });
    await join(yacine.token);
    await setRole(owner.token, member.id, 'admin');

    const kickOwner = await request(h.app).delete(`${base}/frontend-dz/members/${owner.id}`).set(h.auth(member.token));
    expect(kickOwner.status).toBe(403);

    const kick = await request(h.app).delete(`${base}/frontend-dz/members/${yacine.id}`).set(h.auth(member.token));
    expect(kick.status).toBe(200);
    expect(await MembershipModel.exists({ userId: yacine.id })).toBeNull();

    const again = await request(h.app).delete(`${base}/frontend-dz/members/${yacine.id}`).set(h.auth(member.token));
    expect(again.status).toBe(404);

    await setRole(owner.token, member.id, 'member');
    const asMember = await request(h.app).delete(`${base}/frontend-dz/members/${owner.id}`).set(h.auth(member.token));
    expect(asMember.status).toBe(403);
  });

  it('bans: admins can ban members but never the owner or another admin', async () => {
    const { owner, member } = await setup();
    const yacine = await h.user('yacine');
    const lina = await h.user('lina');
    await join(yacine.token);
    await join(lina.token);
    await setRole(owner.token, member.id, 'admin');
    await setRole(owner.token, lina.id, 'admin');

    const banOwner = await request(h.app)
      .post(`${base}/frontend-dz/members/${owner.id}/ban`)
      .set(h.auth(member.token))
      .send({});
    expect(banOwner.status).toBe(403);
    const banPeer = await request(h.app)
      .post(`${base}/frontend-dz/members/${lina.id}/ban`)
      .set(h.auth(member.token))
      .send({});
    expect(banPeer.status).toBe(403);

    const ban = await request(h.app)
      .post(`${base}/frontend-dz/members/${yacine.id}/ban`)
      .set(h.auth(member.token))
      .send({ reason: 'Spam' });
    expect(ban.status).toBe(200);
    expect(ban.body.data.bannedReason).toBe('Spam');

    const detail = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(yacine.token));
    expect(detail.body.data.viewer.banned).toBe(true);
    const asBanned = await request(h.app)
      .get(`${base}/frontend-dz/channels/${'0'.repeat(24)}/messages`)
      .set(h.auth(yacine.token));
    expect(asBanned.status).toBe(403);

    const tooLong = await request(h.app)
      .post(`${base}/frontend-dz/members/${yacine.id}/ban`)
      .set(h.auth(owner.token))
      .send({ reason: 'x'.repeat(301) });
    expect(tooLong.status).toBe(400);
  });

  it('members cannot ban', async () => {
    const { owner, member } = await setup();
    const res = await request(h.app)
      .post(`${base}/frontend-dz/members/${owner.id}/ban`)
      .set(h.auth(member.token))
      .send({});
    expect(res.status).toBe(403);
  });

  it('mutes: moderators mute members, not the owner; muted members cannot post', async () => {
    const { owner, member, general } = await setup();
    const yacine = await h.user('yacine');
    await join(yacine.token);
    await setRole(owner.token, member.id, 'moderator');

    const muteOwner = await request(h.app)
      .post(`${base}/frontend-dz/members/${owner.id}/mute`)
      .set(h.auth(member.token))
      .send({ minutes: 10 });
    expect(muteOwner.status).toBe(403);

    const badMinutes = await request(h.app)
      .post(`${base}/frontend-dz/members/${yacine.id}/mute`)
      .set(h.auth(member.token))
      .send({ minutes: 0 });
    expect(badMinutes.status).toBe(400);

    const mute = await request(h.app)
      .post(`${base}/frontend-dz/members/${yacine.id}/mute`)
      .set(h.auth(member.token))
      .send({ minutes: 10 });
    expect(mute.status).toBe(200);
    expect(new Date(mute.body.data.mutedUntil).getTime()).toBeGreaterThan(Date.now());

    const post = await request(h.app)
      .post(`${base}/frontend-dz/channels/${general._id}/messages`)
      .set(h.auth(yacine.token))
      .send({ content: 'Salam' });
    expect(post.status).toBe(403);
    expect(post.body.error.code).toBe('MUTED');

    const byMember = await request(h.app)
      .post(`${base}/frontend-dz/members/${member.id}/mute`)
      .set(h.auth(yacine.token))
      .send({ minutes: 10 });
    expect(byMember.status).toBe(403);
  });

  it('returns 404 when muting someone who is not a member', async () => {
    const { owner } = await setup();
    const ghost = await h.user('ghost');
    const res = await request(h.app)
      .post(`${base}/frontend-dz/members/${ghost.id}/mute`)
      .set(h.auth(owner.token))
      .send({ minutes: 5 });
    expect(res.status).toBe(404);
  });

  it('404s moderation routes on unknown communities', async () => {
    const { owner, member } = await setup();
    const paths = [
      ['patch', `/nope-dz/members/${member.id}/role`],
      ['delete', `/nope-dz/members/${member.id}`],
      ['post', `/nope-dz/members/${member.id}/ban`],
      ['post', `/nope-dz/members/${member.id}/mute`],
      ['post', '/nope-dz/channels'],
      ['patch', `/nope-dz/channels/${'0'.repeat(24)}`],
      ['delete', `/nope-dz/channels/${'0'.repeat(24)}`],
      ['get', `/nope-dz/channels/${'0'.repeat(24)}/messages`],
      ['post', `/nope-dz/channels/${'0'.repeat(24)}/messages`],
      ['delete', `/nope-dz/channels/${'0'.repeat(24)}/messages/${'0'.repeat(24)}`],
      ['post', `/nope-dz/channels/${'0'.repeat(24)}/messages/${'0'.repeat(24)}/react`],
      ['get', '/nope-dz/search?q=x']
    ] as const;
    for (const [method, path] of paths) {
      const res = await request(h.app)[method](`${base}${path}`).set(h.auth(owner.token)).send({});
      expect(res.status, `${method} ${path}`).toBe(404);
    }
  });
});

describe('channels', () => {
  it('owner creates, renames and deletes channels; members cannot', async () => {
    const { owner, member } = await setup();
    const create = await request(h.app)
      .post(`${base}/frontend-dz/channels`)
      .set(h.auth(owner.token))
      .send({ name: 'Annonces Officielles', type: 'announcement', topic: 'News' });
    expect(create.status).toBe(201);
    expect(create.body.data.slug).toBe('annonces-officielles');
    expect(create.body.data.readOnlyFor).toEqual(['member', 'moderator']);
    const id = create.body.data._id;

    const bad = await request(h.app).post(`${base}/frontend-dz/channels`).set(h.auth(owner.token)).send({ name: '' });
    expect(bad.status).toBe(400);
    const asMember = await request(h.app)
      .post(`${base}/frontend-dz/channels`)
      .set(h.auth(member.token))
      .send({ name: 'hack' });
    expect(asMember.status).toBe(403);

    const patch = await request(h.app)
      .patch(`${base}/frontend-dz/channels/${id}`)
      .set(h.auth(owner.token))
      .send({ name: 'Jobs Alger', topic: 'Offres', position: 9 });
    expect(patch.status).toBe(200);
    expect(patch.body.data).toMatchObject({ slug: 'jobs-alger', topic: 'Offres', position: 9 });

    const patchMember = await request(h.app)
      .patch(`${base}/frontend-dz/channels/${id}`)
      .set(h.auth(member.token))
      .send({ name: 'x' });
    expect(patchMember.status).toBe(403);
    const patchMissing = await request(h.app)
      .patch(`${base}/frontend-dz/channels/${'0'.repeat(24)}`)
      .set(h.auth(owner.token))
      .send({ name: 'x' });
    expect(patchMissing.status).toBe(404);

    const delMember = await request(h.app).delete(`${base}/frontend-dz/channels/${id}`).set(h.auth(member.token));
    expect(delMember.status).toBe(403);
    const del = await request(h.app).delete(`${base}/frontend-dz/channels/${id}`).set(h.auth(owner.token));
    expect(del.status).toBe(200);
    const detail = await request(h.app).get(`${base}/frontend-dz`).set(h.auth(owner.token));
    expect(detail.body.data.channels.map((c: Channel) => c._id)).not.toContain(id);
  });
});

describe('channel messages', () => {
  it('posts, paginates and hydrates authors', async () => {
    const { member, general } = await setup();
    const url = `${base}/frontend-dz/channels/${general._id}/messages`;
    for (const content of ['Salam les amis', 'Qui est à Oran ?', 'Meetup samedi à Alger']) {
      const r = await request(h.app).post(url).set(h.auth(member.token)).send({ content });
      expect(r.status).toBe(201);
      expect(r.body.data.author.name).toBe('Sara Haddad');
    }

    const page1 = await request(h.app).get(`${url}?limit=2`).set(h.auth(member.token));
    expect(page1.status).toBe(200);
    expect(page1.body.data.map((m: { content: string }) => m.content)).toEqual([
      'Qui est à Oran ?',
      'Meetup samedi à Alger'
    ]);
    expect(page1.body.meta.cursor).toBeTruthy();

    const page2 = await request(h.app)
      .get(`${url}?limit=2&cursor=${encodeURIComponent(page1.body.meta.cursor)}`)
      .set(h.auth(member.token));
    expect(page2.body.data.map((m: { content: string }) => m.content)).toEqual(['Salam les amis']);
    expect(page2.body.meta.cursor).toBeUndefined();
  });

  it('rejects empty messages, non-members, unknown channels and read-only channels', async () => {
    const { owner, member, general, welcome } = await setup();
    const outsider = await h.user('out');
    const url = `${base}/frontend-dz/channels/${general._id}/messages`;

    expect((await request(h.app).post(url).set(h.auth(member.token)).send({ content: '   ' })).status).toBe(400);
    expect((await request(h.app).post(url).set(h.auth(outsider.token)).send({ content: 'hi' })).status).toBe(403);
    expect((await request(h.app).get(url).set(h.auth(outsider.token))).status).toBe(403);

    const missing = await request(h.app)
      .post(`${base}/frontend-dz/channels/${'0'.repeat(24)}/messages`)
      .set(h.auth(member.token))
      .send({ content: 'hi' });
    expect(missing.status).toBe(404);

    const ro = await request(h.app)
      .post(`${base}/frontend-dz/channels/${welcome._id}/messages`)
      .set(h.auth(member.token))
      .send({ content: 'hi' });
    expect(ro.status).toBe(403);
    expect(ro.body.error.code).toBe('READ_ONLY');

    const ownerRo = await request(h.app)
      .post(`${base}/frontend-dz/channels/${welcome._id}/messages`)
      .set(h.auth(owner.token))
      .send({ content: 'Bienvenue à tous', attachments: [{ url: 'https://cdn.work.dz/a.png', type: 'image' }] });
    expect(ownerRo.status).toBe(201);
  });

  it('does not leak messages of another community through its channel id', async () => {
    const { owner, member } = await setup();
    const other = await createCommunity(owner.token, 'backend-dz');
    const otherGeneral = other.channels.find((ch) => ch.slug === 'general')!;
    await request(h.app)
      .post(`${base}/backend-dz/channels/${otherGeneral._id}/messages`)
      .set(h.auth(owner.token))
      .send({ content: 'Secret backend plans' });

    const res = await request(h.app)
      .get(`${base}/frontend-dz/channels/${otherGeneral._id}/messages`)
      .set(h.auth(member.token));
    expect(res.status).toBe(404);
  });

  it('deletes own messages, lets moderators delete any, forbids other members', async () => {
    const { owner, member, general } = await setup();
    const yacine = await h.user('yacine');
    await join(yacine.token);
    const url = `${base}/frontend-dz/channels/${general._id}/messages`;
    const m1 = (await request(h.app).post(url).set(h.auth(member.token)).send({ content: 'Un' })).body.data._id;
    const m2 = (await request(h.app).post(url).set(h.auth(member.token)).send({ content: 'Deux' })).body.data._id;

    expect((await request(h.app).delete(`${url}/${m1}`).set(h.auth(yacine.token))).status).toBe(403);
    expect((await request(h.app).delete(`${url}/${m1}`).set(h.auth(member.token))).status).toBe(200);
    await setRole(owner.token, yacine.id, 'moderator');
    expect((await request(h.app).delete(`${url}/${m2}`).set(h.auth(yacine.token))).status).toBe(200);
    expect(
      (
        await request(h.app)
          .delete(`${url}/${'0'.repeat(24)}`)
          .set(h.auth(member.token))
      ).status
    ).toBe(404);

    const list = await request(h.app).get(url).set(h.auth(member.token));
    expect(list.body.data).toHaveLength(0);
  });

  it('cannot moderate a message that belongs to another community', async () => {
    const { owner, member } = await setup();
    const yacine = await h.user('yacine');
    const other = await createCommunity(yacine.token, 'backend-dz');
    const otherGeneral = other.channels.find((ch) => ch.slug === 'general')!;
    const msg = await request(h.app)
      .post(`${base}/backend-dz/channels/${otherGeneral._id}/messages`)
      .set(h.auth(yacine.token))
      .send({ content: 'Backend only' });
    await setRole(owner.token, member.id, 'moderator');

    const del = await request(h.app)
      .delete(`${base}/frontend-dz/channels/${otherGeneral._id}/messages/${msg.body.data._id}`)
      .set(h.auth(member.token));
    expect(del.status).toBe(404);

    const react = await request(h.app)
      .post(`${base}/frontend-dz/channels/${otherGeneral._id}/messages/${msg.body.data._id}/react`)
      .set(h.auth(member.token))
      .send({ emoji: '🔥' });
    expect(react.status).toBe(404);
  });

  it('toggles reactions and validates the emoji', async () => {
    const { member, general } = await setup();
    const url = `${base}/frontend-dz/channels/${general._id}/messages`;
    const id = (await request(h.app).post(url).set(h.auth(member.token)).send({ content: 'Top' })).body.data._id;

    const on = await request(h.app).post(`${url}/${id}/react`).set(h.auth(member.token)).send({ emoji: '🔥' });
    expect(on.status).toBe(200);
    expect(on.body.data).toHaveLength(1);
    const off = await request(h.app).post(`${url}/${id}/react`).set(h.auth(member.token)).send({ emoji: '🔥' });
    expect(off.body.data).toHaveLength(0);

    expect((await request(h.app).post(`${url}/${id}/react`).set(h.auth(member.token)).send({})).status).toBe(400);
    const missing = await request(h.app)
      .post(`${url}/${'0'.repeat(24)}/react`)
      .set(h.auth(member.token))
      .send({ emoji: '🔥' });
    expect(missing.status).toBe(404);
  });
});

describe('search', () => {
  it('finds messages case-insensitively and treats the query literally', async () => {
    const { member, general } = await setup();
    const url = `${base}/frontend-dz/channels/${general._id}/messages`;
    await request(h.app).post(url).set(h.auth(member.token)).send({ content: 'Offre React à Alger (CDI)' });
    await request(h.app).post(url).set(h.auth(member.token)).send({ content: 'Rien à voir' });

    const s = await request(h.app).get(`${base}/frontend-dz/search?q=react`).set(h.auth(member.token));
    expect(s.status).toBe(200);
    expect(s.body.data).toHaveLength(1);

    const empty = await request(h.app).get(`${base}/frontend-dz/search`).set(h.auth(member.token));
    expect(empty.body.data).toEqual([]);

    const literal = await request(h.app).get(`${base}/frontend-dz/search?q=(CDI`).set(h.auth(member.token));
    expect(literal.status).toBe(200);
    expect(literal.body.data).toHaveLength(1);
  });
});
