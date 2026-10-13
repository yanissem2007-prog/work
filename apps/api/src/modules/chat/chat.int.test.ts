import { describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { MessageModel, RoomModel } from './chat.model';

const h = useTestApp();
const base = '/api/v1/chat';
const missingId = () => String(new mongoose.Types.ObjectId());

async function dm(token: string, otherId: string) {
  const res = await request(h.app).post(`${base}/rooms/dm/${otherId}`).set(h.auth(token));
  expect(res.status).toBe(200);
  return res.body.data as { id: string; title: string; type: string };
}

async function send(token: string, roomId: string, content: string) {
  const res = await request(h.app).post(`${base}/rooms/${roomId}/messages`).set(h.auth(token)).send({ content });
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; content: string };
}

async function trio() {
  const amine = await h.user('a', { name: 'Amine Benali' });
  const sara = await h.user('s', { name: 'Sara Haddad' });
  const yacine = await h.user('y', { name: 'Yacine Meziane' });
  return { amine, sara, yacine };
}

describe('auth', () => {
  it('rejects anonymous requests', async () => {
    expect((await request(h.app).get(`${base}/rooms`)).status).toBe(401);
  });
});

describe('direct messages', () => {
  it('opens a DM once and titles it after the other member', async () => {
    const { amine, sara } = await trio();
    const r1 = await dm(amine.token, sara.id);
    expect(r1).toMatchObject({ type: 'dm', title: 'Sara Haddad' });
    const r2 = await dm(sara.token, amine.id);
    expect(r2.id).toBe(r1.id);
    expect(r2.title).toBe('Amine Benali');
    expect(await RoomModel.countDocuments()).toBe(1);
  });

  it('refuses self-DMs, malformed ids and unknown users', async () => {
    const { amine } = await trio();
    expect((await request(h.app).post(`${base}/rooms/dm/${amine.id}`).set(h.auth(amine.token))).status).toBe(400);
    expect((await request(h.app).post(`${base}/rooms/dm/nope`).set(h.auth(amine.token))).status).toBe(400);
    expect((await request(h.app).post(`${base}/rooms/dm/${missingId()}`).set(h.auth(amine.token))).status).toBe(404);
    expect(await RoomModel.countDocuments()).toBe(0);
  });
});

describe('group rooms', () => {
  it('creates a group, lists it, and lets the admin rename and add members', async () => {
    const { amine, sara, yacine } = await trio();
    const create = await request(h.app)
      .post(`${base}/rooms/group`)
      .set(h.auth(amine.token))
      .send({ name: 'Devs Alger', memberIds: [sara.id] });
    expect(create.status).toBe(201);
    expect(create.body.data).toMatchObject({ type: 'group', title: 'Devs Alger', isAdmin: true });
    const id = create.body.data.id;

    const rooms = await request(h.app).get(`${base}/rooms`).set(h.auth(sara.token));
    expect(rooms.body.data.map((r: { id: string; isAdmin: boolean }) => [r.id, r.isAdmin])).toEqual([[id, false]]);

    const rename = await request(h.app)
      .patch(`${base}/rooms/${id}`)
      .set(h.auth(amine.token))
      .send({ name: 'Devs Alger & Oran', avatar: 'https://cdn.work.dz/g.png' });
    expect(rename.status).toBe(200);
    expect(rename.body.data.title).toBe('Devs Alger & Oran');

    const add = await request(h.app)
      .post(`${base}/rooms/${id}/members`)
      .set(h.auth(amine.token))
      .send({ memberIds: [yacine.id] });
    expect(add.status).toBe(200);
    expect((await RoomModel.findById(id).lean())?.members.map(String)).toContain(yacine.id);
  });

  it('validates group payloads', async () => {
    const { amine } = await trio();
    const noMembers = await request(h.app)
      .post(`${base}/rooms/group`)
      .set(h.auth(amine.token))
      .send({ name: 'Solo', memberIds: [] });
    expect(noMembers.status).toBe(400);
    const badIds = await request(h.app)
      .post(`${base}/rooms/group`)
      .set(h.auth(amine.token))
      .send({ name: 'Groupe', memberIds: ['not-an-id'] });
    expect(badIds.status).toBe(400);
  });

  it('only admins rename or add members', async () => {
    const { amine, sara, yacine } = await trio();
    const id = (
      await request(h.app)
        .post(`${base}/rooms/group`)
        .set(h.auth(amine.token))
        .send({ name: 'Devs Alger', memberIds: [sara.id] })
    ).body.data.id;
    expect((await request(h.app).patch(`${base}/rooms/${id}`).set(h.auth(sara.token)).send({ name: 'x' })).status).toBe(
      403
    );
    const add = await request(h.app)
      .post(`${base}/rooms/${id}/members`)
      .set(h.auth(sara.token))
      .send({ memberIds: [yacine.id] });
    expect(add.status).toBe(403);
    const badAdd = await request(h.app)
      .post(`${base}/rooms/${id}/members`)
      .set(h.auth(amine.token))
      .send({ memberIds: ['nope'] });
    expect(badAdd.status).toBe(400);
  });

  it('removes members: admins remove anyone, members only themselves', async () => {
    const { amine, sara, yacine } = await trio();
    const id = (
      await request(h.app)
        .post(`${base}/rooms/group`)
        .set(h.auth(amine.token))
        .send({ name: 'Devs Alger', memberIds: [sara.id, yacine.id] })
    ).body.data.id;

    expect(
      (await request(h.app).delete(`${base}/rooms/${id}/members/${yacine.id}`).set(h.auth(sara.token))).status
    ).toBe(403);
    expect((await request(h.app).delete(`${base}/rooms/${id}/members/${sara.id}`).set(h.auth(sara.token))).status).toBe(
      200
    );
    expect(
      (await request(h.app).delete(`${base}/rooms/${id}/members/${yacine.id}`).set(h.auth(amine.token))).status
    ).toBe(200);
    expect((await RoomModel.findById(id).lean())?.members.map(String)).toEqual([amine.id]);
    expect(
      (await request(h.app).delete(`${base}/rooms/${missingId()}/members/${sara.id}`).set(h.auth(amine.token))).status
    ).toBe(404);
  });

  it('leaving drops membership and admin rights', async () => {
    const { amine, sara } = await trio();
    const id = (
      await request(h.app)
        .post(`${base}/rooms/group`)
        .set(h.auth(amine.token))
        .send({ name: 'Devs Alger', memberIds: [sara.id] })
    ).body.data.id;
    expect((await request(h.app).post(`${base}/rooms/${id}/leave`).set(h.auth(amine.token))).status).toBe(200);
    const room = await RoomModel.findById(id).lean();
    expect(room?.members.map(String)).toEqual([sara.id]);
    expect(room?.admins).toEqual([]);
  });
});

describe('messages', () => {
  it('sends, updates the room preview and paginates history', async () => {
    const { amine, sara } = await trio();
    const room = await dm(amine.token, sara.id);
    for (const c of ['Salam Sara', 'Ça va ?', 'On se voit à Bab Ezzouar ?']) await send(amine.token, room.id, c);

    const attach = await request(h.app)
      .post(`${base}/rooms/${room.id}/messages`)
      .set(h.auth(sara.token))
      .send({ attachments: [{ url: 'https://cdn.work.dz/cv.pdf', type: 'file', name: 'cv.pdf' }] });
    expect(attach.status).toBe(201);
    const stored = await RoomModel.findById(room.id).lean();
    expect(stored?.lastMessage?.content).toBe('📎 Attachment');

    const p1 = await request(h.app).get(`${base}/rooms/${room.id}/messages?limit=2`).set(h.auth(sara.token));
    expect(p1.status).toBe(200);
    expect(p1.body.data).toHaveLength(2);
    expect(p1.body.meta.cursor).toBeTruthy();
    const p2 = await request(h.app)
      .get(`${base}/rooms/${room.id}/messages?limit=2&cursor=${encodeURIComponent(p1.body.meta.cursor)}`)
      .set(h.auth(sara.token));
    expect(p2.body.data.map((m: { content: string }) => m.content)).toEqual(['Salam Sara', 'Ça va ?']);
  });

  it('rejects empty messages and non-members', async () => {
    const { amine, sara, yacine } = await trio();
    const room = await dm(amine.token, sara.id);
    const empty = await request(h.app).post(`${base}/rooms/${room.id}/messages`).set(h.auth(amine.token)).send({});
    expect(empty.status).toBe(400);
    const intruder = await request(h.app)
      .post(`${base}/rooms/${room.id}/messages`)
      .set(h.auth(yacine.token))
      .send({ content: 'coucou' });
    expect(intruder.status).toBe(404);
    expect((await request(h.app).get(`${base}/rooms/${room.id}/messages`).set(h.auth(yacine.token))).status).toBe(404);
  });

  it('edits and deletes only your own messages', async () => {
    const { amine, sara } = await trio();
    const room = await dm(amine.token, sara.id);
    const m = await send(amine.token, room.id, 'Typo');

    expect(
      (await request(h.app).patch(`${base}/messages/${m._id}`).set(h.auth(sara.token)).send({ content: 'x' })).status
    ).toBe(404);
    const edit = await request(h.app)
      .patch(`${base}/messages/${m._id}`)
      .set(h.auth(amine.token))
      .send({ content: 'Corrigé' });
    expect(edit.status).toBe(200);
    expect(edit.body.data).toMatchObject({ content: 'Corrigé', edited: true });
    const blank = await request(h.app)
      .patch(`${base}/messages/${m._id}`)
      .set(h.auth(amine.token))
      .send({ content: '' });
    expect(blank.status).toBe(400);

    expect((await request(h.app).delete(`${base}/messages/${m._id}`).set(h.auth(sara.token))).status).toBe(404);
    expect((await request(h.app).delete(`${base}/messages/${m._id}`).set(h.auth(amine.token))).status).toBe(200);
    const list = await request(h.app).get(`${base}/rooms/${room.id}/messages`).set(h.auth(amine.token));
    expect(list.body.data).toHaveLength(0);
  });

  it('toggles reactions for room members only', async () => {
    const { amine, sara, yacine } = await trio();
    const room = await dm(amine.token, sara.id);
    const m = await send(amine.token, room.id, 'Bonne nouvelle !');

    const on = await request(h.app)
      .post(`${base}/messages/${m._id}/react`)
      .set(h.auth(sara.token))
      .send({ emoji: '🎉' });
    expect(on.status).toBe(200);
    expect(on.body.data).toEqual([{ emoji: '🎉', userId: sara.id }]);
    const off = await request(h.app)
      .post(`${base}/messages/${m._id}/react`)
      .set(h.auth(sara.token))
      .send({ emoji: '🎉' });
    expect(off.body.data).toEqual([]);

    expect((await request(h.app).post(`${base}/messages/${m._id}/react`).set(h.auth(sara.token)).send({})).status).toBe(
      400
    );
    const missing = await request(h.app)
      .post(`${base}/messages/${missingId()}/react`)
      .set(h.auth(sara.token))
      .send({ emoji: '🎉' });
    expect(missing.status).toBe(404);

    const outsider = await request(h.app)
      .post(`${base}/messages/${m._id}/react`)
      .set(h.auth(yacine.token))
      .send({ emoji: '😈' });
    expect(outsider.status).toBe(404);
    expect((await MessageModel.findById(m._id).lean())?.reactions).toEqual([]);
  });

  it('marks messages as read for members only', async () => {
    const { amine, sara, yacine } = await trio();
    const room = await dm(amine.token, sara.id);
    const m = await send(amine.token, room.id, 'Lu ?');

    expect((await request(h.app).post(`${base}/rooms/${room.id}/read`).set(h.auth(sara.token))).status).toBe(200);
    expect((await MessageModel.findById(m._id).lean())?.readBy.map(String).sort()).toEqual([amine.id, sara.id].sort());

    expect((await request(h.app).post(`${base}/rooms/${room.id}/read`).set(h.auth(yacine.token))).status).toBe(404);
    expect((await MessageModel.findById(m._id).lean())?.readBy.map(String)).not.toContain(yacine.id);
  });
});
