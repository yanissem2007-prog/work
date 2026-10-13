import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import type { Server } from 'socket.io';
import { io as connect, type Socket as ClientSocket } from 'socket.io-client';
import { useTestApp } from '../test/harness';

// Signup XP awards write badge notifications asynchronously; keep them out of notif:fetch.
vi.mock('../modules/gamification/xp.service', () => ({ awardXp: vi.fn(async () => null) }));

const h = useTestApp();

let http: HttpServer;
let io: Server;
let url: string;
const clients: ClientSocket[] = [];

beforeAll(async () => {
  const { attachSockets } = await import('./index');
  http = createServer();
  io = attachSockets(http);
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
});

afterEach(() => {
  while (clients.length) clients.pop()!.disconnect();
});

afterAll(async () => {
  await new Promise<void>((resolve) => io.close(() => resolve()));
});

function client(token?: string) {
  const s = connect(url, { auth: token ? { token } : {}, transports: ['websocket'], reconnection: false });
  clients.push(s);
  return s;
}

async function connected(token: string) {
  const s = client(token);
  await new Promise<void>((resolve, reject) => {
    s.once('connect', () => resolve());
    s.once('connect_error', reject);
  });
  return s;
}

function next<T>(s: ClientSocket, event: string, timeoutMs = 2000) {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    s.once(event, (payload: T) => {
      clearTimeout(t);
      resolve(payload);
    });
  });
}

/** Resolves true if `event` arrives within the window, false otherwise. */
function arrives(s: ClientSocket, event: string, windowMs = 300) {
  return new Promise<boolean>((resolve) => {
    const onEvent = () => {
      clearTimeout(t);
      resolve(true);
    };
    const t = setTimeout(() => {
      s.off(event, onEvent);
      resolve(false);
    }, windowMs);
    s.once(event, onEvent);
  });
}

const inRoom = (room: string, socketId: string) => io.of('/').adapter.rooms.get(room)?.has(socketId) ?? false;

async function until(cond: () => boolean, timeoutMs = 2000) {
  const end = Date.now() + timeoutMs;
  while (!cond()) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 20));
  }
}

const settle = () => new Promise((r) => setTimeout(r, 150));

describe('handshake', () => {
  it('rejects connections without a token or with a bad token', async () => {
    const anon = client();
    expect((await next<Error>(anon, 'connect_error')).message).toBe('UNAUTHORIZED');
    const forged = client('not.a.jwt');
    expect((await next<Error>(forged, 'connect_error')).message).toBe('UNAUTHORIZED');
  });

  it('joins the personal room and broadcasts presence on connect and disconnect', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const watcher = await connected(sara.token);

    const online = next<{ userId: string; online: boolean }>(watcher, 'presence:update');
    const s = await connected(amine.token);
    expect(await online).toEqual({ userId: amine.id, online: true });
    await until(() => inRoom(`user:${amine.id}`, s.id!));

    const offline = next<{ userId: string; online: boolean }>(watcher, 'presence:update');
    s.disconnect();
    expect(await offline).toEqual({ userId: amine.id, online: false });
  });
});

describe('chat handler', () => {
  async function dmRoom() {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const yacine = await h.user('y');
    const room = await request(h.app).post(`/api/v1/chat/rooms/dm/${sara.id}`).set(h.auth(amine.token));
    return { amine, sara, yacine, roomId: room.body.data.id as string };
  }

  it('auto-joins member rooms and relays REST messages and typing', async () => {
    const { amine, sara, roomId } = await dmRoom();
    const sa = await connected(sara.token);
    const am = await connected(amine.token);
    await until(() => inRoom(`room:${roomId}`, sa.id!) && inRoom(`room:${roomId}`, am.id!));

    const incoming = next<{ content: string }>(sa, 'chat:new');
    await request(h.app)
      .post(`/api/v1/chat/rooms/${roomId}/messages`)
      .set(h.auth(amine.token))
      .send({ content: 'Salam Sara' });
    expect((await incoming).content).toBe('Salam Sara');

    const typing = next<{ roomId: string; userId: string; typing: boolean }>(sa, 'chat:typing');
    am.emit('chat:typing', { roomId, typing: 1 });
    expect(await typing).toEqual({ roomId, userId: amine.id, typing: true });

    am.emit('chat:leave', roomId);
    await until(() => !inRoom(`room:${roomId}`, am.id!));
  });

  it('lets members re-join explicitly but keeps outsiders out', async () => {
    const { sara, yacine, roomId } = await dmRoom();
    const sa = await connected(sara.token);
    await until(() => inRoom(`room:${roomId}`, sa.id!));
    sa.emit('chat:leave', roomId);
    await until(() => !inRoom(`room:${roomId}`, sa.id!));
    sa.emit('chat:join', roomId);
    await until(() => inRoom(`room:${roomId}`, sa.id!));

    const ya = await connected(yacine.token);
    ya.emit('chat:join', roomId);
    await settle();
    expect(inRoom(`room:${roomId}`, ya.id!)).toBe(false);
  });

  it('does not relay typing from someone outside the room', async () => {
    const { sara, yacine, roomId } = await dmRoom();
    const sa = await connected(sara.token);
    await until(() => inRoom(`room:${roomId}`, sa.id!));
    const ya = await connected(yacine.token);

    const got = arrives(sa, 'chat:typing');
    ya.emit('chat:typing', { roomId, typing: true });
    expect(await got).toBe(false);
  });
});

describe('channel handler', () => {
  async function community(ownerToken: string, slug: string) {
    const res = await request(h.app).post('/api/v1/communities').set(h.auth(ownerToken)).send({ slug, name: slug });
    const c = res.body.data as { _id: string; channels: { _id: string; slug: string }[] };
    return { id: c._id, general: c.channels.find((ch) => ch.slug === 'general')!._id };
  }

  it('auto-joins community rooms, joins channels and relays typing to channel peers', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const fdz = await community(amine.token, 'frontend-dz');
    await request(h.app).post('/api/v1/communities/frontend-dz/join').set(h.auth(sara.token));

    const am = await connected(amine.token);
    const sa = await connected(sara.token);
    await until(() => inRoom(`community:${fdz.id}`, am.id!) && inRoom(`community:${fdz.id}`, sa.id!));

    am.emit('channel:join', { channelId: fdz.general, communityId: fdz.id });
    sa.emit('channel:join', { channelId: fdz.general, communityId: fdz.id });
    await until(() => inRoom(`channel:${fdz.general}`, am.id!) && inRoom(`channel:${fdz.general}`, sa.id!));

    const typing = next<{ channelId: string; userId: string; typing: boolean }>(sa, 'channel:typing');
    am.emit('channel:typing', { channelId: fdz.general, typing: true });
    expect(await typing).toEqual({ channelId: fdz.general, userId: amine.id, typing: true });

    const msg = next<{ content: string }>(sa, 'channel:new');
    await request(h.app)
      .post(`/api/v1/communities/frontend-dz/channels/${fdz.general}/messages`)
      .set(h.auth(amine.token))
      .send({ content: 'Meetup samedi à Alger' });
    expect((await msg).content).toBe('Meetup samedi à Alger');

    sa.emit('channel:leave', fdz.general);
    await until(() => !inRoom(`channel:${fdz.general}`, sa.id!));
  });

  it('refuses non-members and channels that belong to another community', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const fdz = await community(amine.token, 'frontend-dz');
    const bdz = await community(amine.token, 'backend-dz');
    await request(h.app).post('/api/v1/communities/frontend-dz/join').set(h.auth(sara.token));
    const sa = await connected(sara.token);

    sa.emit('channel:join', { channelId: bdz.general, communityId: bdz.id });
    sa.emit('channel:join', { channelId: bdz.general, communityId: fdz.id });
    await settle();
    expect(inRoom(`channel:${bdz.general}`, sa.id!)).toBe(false);
  });

  it('does not relay channel typing from sockets outside the channel', async () => {
    const amine = await h.user('a');
    const sara = await h.user('s');
    const fdz = await community(amine.token, 'frontend-dz');
    const am = await connected(amine.token);
    am.emit('channel:join', { channelId: fdz.general, communityId: fdz.id });
    await until(() => inRoom(`channel:${fdz.general}`, am.id!));

    const sa = await connected(sara.token);
    const got = arrives(am, 'channel:typing');
    sa.emit('channel:typing', { channelId: fdz.general, typing: true });
    expect(await got).toBe(false);
  });
});

describe('notifications handler', () => {
  it('returns unread notifications on notif:fetch and pushes to the user room', async () => {
    const sara = await h.user('s');
    const { NotificationModel } = await import('../modules/notifications/notifications.model');
    await NotificationModel.create([
      { userId: sara.id, type: 'system', category: 'system', title: 'Bienvenue' },
      { userId: sara.id, type: 'system', category: 'system', title: 'Déjà lu', read: true }
    ]);
    const sa = await connected(sara.token);

    const list = await sa.emitWithAck('notif:fetch');
    expect(list.map((n: { title: string }) => n.title)).toEqual(['Bienvenue']);

    await until(() => inRoom(`user:${sara.id}`, sa.id!));
    const { pushNotification } = await import('./notifications.handler');
    const pushed = next<{ title: string }>(sa, 'notif:push');
    await pushNotification(io, sara.id, { title: 'Nouvelle offre à Oran' });
    expect((await pushed).title).toBe('Nouvelle offre à Oran');
  });
});
