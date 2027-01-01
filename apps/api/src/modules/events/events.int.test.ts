import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { EventModel, RsvpModel, EventAnnouncementModel } from './events.model';
import { CommunityModel, MembershipModel } from '../communities/communities.model';

const ai = vi.hoisted(() => ({ enabled: false }));
vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => ai.enabled,
  openai: () => null
}));

const h = useTestApp();

const HOUR = 3_600_000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

type Emit = { room: string; event: string; payload: Record<string, unknown> };
let emits: Emit[] = [];

beforeEach(async () => {
  emits = [];
  const { setIO } = await import('../../sockets/registry');
  const fakeIo = {
    to: (room: string) => ({
      emit: (event: string, payload: Record<string, unknown>) => {
        // Only event pushes; signup XP/badge notifications share the socket.
        if (payload?.type === 'event') emits.push({ room, event, payload });
      }
    })
  };
  setIO(fakeIo as never);
});

afterEach(async () => {
  const { setIO } = await import('../../sockets/registry');
  setIO(null as never);
});

async function createEvent(token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(h.app)
    .post('/api/v1/events')
    .set(h.auth(token))
    .send({
      title: 'DevFest Algiers 2026',
      type: 'conference',
      hostType: 'user',
      online: false,
      location: 'ESI, Oued Smar',
      startsAt: iso(48 * HOUR),
      endsAt: iso(56 * HOUR),
      tags: ['flutter', 'cloud'],
      ...overrides
    });
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; slug: string; title: string };
}

async function communityWith(
  ownerId: string,
  slug: string,
  extra: { userId: string; role: 'admin' | 'moderator' | 'member' }[] = []
) {
  const c = await CommunityModel.create({ slug, name: 'GDG Constantine', ownerId });
  await MembershipModel.create({ communityId: c._id, userId: ownerId, role: 'owner' });
  for (const m of extra) await MembershipModel.create({ communityId: c._id, userId: m.userId, role: m.role });
  return c;
}

describe('POST /api/v1/events', () => {
  it('requires authentication', async () => {
    const res = await request(h.app).post('/api/v1/events').send({});
    expect(res.status).toBe(401);
  });

  it('rejects invalid payloads with 400', async () => {
    const { token } = await h.user('ev1');
    const res = await request(h.app)
      .post('/api/v1/events')
      .set(h.auth(token))
      .send({ title: 'x', type: 'party', hostType: 'user' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('creates a user-hosted event, auto-RSVPs the organizer and dedupes the slug', async () => {
    const { token, id } = await h.user('ev2');
    const first = await createEvent(token);
    const second = await createEvent(token);

    expect(first.slug).toBe('devfest-algiers-2026');
    expect(second.slug).toBe('devfest-algiers-2026-2');

    const rsvp = await RsvpModel.findOne({ eventId: first._id, userId: id }).lean();
    expect(rsvp).toMatchObject({ status: 'going', role: 'organizer' });
    const stored = await EventModel.findById(first._id).lean();
    expect(stored?.counts?.going).toBe(1);
    expect(stored?.hostRef).toBe('User');
  });

  it('requires hostSlug for community events and 404s an unknown community', async () => {
    const { token } = await h.user('ev3');
    const noSlug = await request(h.app)
      .post('/api/v1/events')
      .set(h.auth(token))
      .send({
        title: 'Hack Oran',
        type: 'hackathon',
        hostType: 'community',
        startsAt: iso(HOUR),
        endsAt: iso(2 * HOUR)
      });
    expect(noSlug.status).toBe(400);
    expect(noSlug.body.error.code).toBe('NO_HOST');

    const missing = await request(h.app)
      .post('/api/v1/events')
      .set(h.auth(token))
      .send({
        title: 'Hack Oran',
        type: 'hackathon',
        hostType: 'community',
        hostSlug: 'ghost',
        startsAt: iso(HOUR),
        endsAt: iso(2 * HOUR)
      });
    expect(missing.status).toBe(404);
  });

  it('only lets community admins host, and pushes to the other members', async () => {
    const owner = await h.user('ev4');
    const member = await h.user('ev5');
    await communityWith(owner.id, 'gdg-constantine', [{ userId: member.id, role: 'member' }]);

    const denied = await request(h.app)
      .post('/api/v1/events')
      .set(h.auth(member.token))
      .send({
        title: 'Flutter Meetup',
        type: 'meetup',
        hostType: 'community',
        hostSlug: 'gdg-constantine',
        startsAt: iso(HOUR),
        endsAt: iso(2 * HOUR)
      });
    expect(denied.status).toBe(403);

    const ev = await createEvent(owner.token, { hostType: 'community', hostSlug: 'gdg-constantine' });
    const stored = await EventModel.findById(ev._id).lean();
    expect(stored?.hostRef).toBe('Community');
    expect(emits).toEqual([
      expect.objectContaining({ room: `user:${member.id}`, payload: expect.objectContaining({ kind: 'new' }) })
    ]);
  });
});

describe('GET /api/v1/events', () => {
  it('lists published upcoming events by default and filters by scope, type and host', async () => {
    const { token } = await h.user('ev6');
    const upcoming = await createEvent(token, { title: 'Upcoming Workshop', type: 'workshop' });
    await createEvent(token, {
      title: 'Past Meetup',
      type: 'meetup',
      startsAt: iso(-10 * HOUR),
      endsAt: iso(-8 * HOUR)
    });
    await createEvent(token, { title: 'Live Webinar', type: 'webinar', startsAt: iso(-HOUR), endsAt: iso(HOUR) });
    const draft = await createEvent(token, { title: 'Draft Hackathon', type: 'hackathon' });
    await EventModel.updateOne({ _id: draft._id }, { $set: { status: 'draft' } });

    const all = await request(h.app).get('/api/v1/events');
    expect(all.status).toBe(200);
    expect(all.body.data.map((e: { title: string }) => e.title).sort()).toEqual(['Live Webinar', 'Upcoming Workshop']);
    expect(all.body.data[0].host.handle).toBe('amine_ev6');

    const titles = async (qs: string) =>
      (await request(h.app).get(`/api/v1/events?${qs}`)).body.data.map((e: { title: string }) => e.title);

    expect(await titles('scope=upcoming')).toEqual(['Upcoming Workshop']);
    expect(await titles('scope=past')).toEqual(['Past Meetup']);
    expect(await titles('scope=live')).toEqual(['Live Webinar']);
    expect(await titles('type=workshop,meetup')).toEqual(['Upcoming Workshop']);
    expect(await titles('host=community')).toEqual([]);
    expect(await titles('host=university')).toEqual([]);
    expect(await titles('scope=upcoming&limit=1')).toHaveLength(1);

    const mine = await request(h.app).get('/api/v1/events/mine').set(h.auth(token));
    expect(mine.body.data.map((e: { _id: string }) => e._id)).toContain(upcoming._id);
  });

  it('supports full-text search', async () => {
    const { token } = await h.user('ev7');
    await createEvent(token, { title: 'Kotlin Night Blida', tags: ['android'] });
    await createEvent(token, { title: 'Rust Workshop Setif' });
    await EventModel.syncIndexes();
    const res = await request(h.app).get('/api/v1/events?q=kotlin');
    expect(res.body.data.map((e: { title: string }) => e.title)).toEqual(['Kotlin Night Blida']);
  });

  it('lists a community events and returns [] for unknown communities', async () => {
    const owner = await h.user('ev8');
    await communityWith(owner.id, 'dz-devs');
    await createEvent(owner.token, { hostType: 'community', hostSlug: 'dz-devs', title: 'DZ Devs Meetup' });

    const res = await request(h.app).get('/api/v1/events/community/dz-devs');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].host.slug).toBe('dz-devs');

    const none = await request(h.app).get('/api/v1/events/community/nope');
    expect(none.body.data).toEqual([]);
  });

  it('fetches detail by id or slug and 404s otherwise', async () => {
    const { token } = await h.user('ev9');
    const ev = await createEvent(token);
    const byId = await request(h.app).get(`/api/v1/events/${ev._id}`);
    expect(byId.status).toBe(200);
    expect(byId.body.data.slug).toBe(ev.slug);
    expect(byId.body.data.viewer).toEqual({ rsvp: null });

    const bySlug = await request(h.app).get(`/api/v1/events/${ev.slug}`);
    expect(bySlug.body.data._id).toBe(ev._id);

    const missing = await request(h.app).get(`/api/v1/events/${new mongoose.Types.ObjectId()}`);
    expect(missing.status).toBe(404);
  });
});

describe('PATCH /api/v1/events/:id and cancel', () => {
  it('lets the creator edit but forbids strangers', async () => {
    const owner = await h.user('ev10');
    const stranger = await h.user('ev11');
    const ev = await createEvent(owner.token);

    const denied = await request(h.app)
      .patch(`/api/v1/events/${ev._id}`)
      .set(h.auth(stranger.token))
      .send({ title: 'Hijacked' });
    expect(denied.status).toBe(403);

    const startsAt = iso(72 * HOUR);
    const res = await request(h.app)
      .patch(`/api/v1/events/${ev._id}`)
      .set(h.auth(owner.token))
      .send({ title: 'DevFest Algiers — Day 2', startsAt, endsAt: iso(80 * HOUR), rsvpDeadline: iso(60 * HOUR) });
    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('DevFest Algiers — Day 2');
    expect(new Date(res.body.data.startsAt).toISOString()).toBe(startsAt);
  });

  it('lets community admins manage community-hosted events', async () => {
    const owner = await h.user('ev12');
    const admin = await h.user('ev13');
    await communityWith(owner.id, 'gdg-algiers', [{ userId: admin.id, role: 'admin' }]);
    const ev = await createEvent(owner.token, { hostType: 'community', hostSlug: 'gdg-algiers' });

    const res = await request(h.app)
      .patch(`/api/v1/events/${ev._id}`)
      .set(h.auth(admin.token))
      .send({ location: 'Cyberparc Sidi Abdellah' });
    expect(res.status).toBe(200);
    expect(res.body.data.location).toBe('Cyberparc Sidi Abdellah');
  });

  it('403s for unknown events', async () => {
    const { token } = await h.user('ev14');
    const res = await request(h.app).post(`/api/v1/events/${new mongoose.Types.ObjectId()}/cancel`).set(h.auth(token));
    expect(res.status).toBe(403);
  });

  it('cancels and notifies every attendee', async () => {
    const owner = await h.user('ev15');
    const guest = await h.user('ev16');
    const ev = await createEvent(owner.token);
    await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token)).send({ status: 'maybe' });

    const res = await request(h.app).post(`/api/v1/events/${ev._id}/cancel`).set(h.auth(owner.token));
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');

    const { NotificationModel } = await import('../notifications/notifications.model');
    const notifs = await NotificationModel.find({ type: 'event_cancelled' }).lean();
    expect(notifs.map((n) => String(n.userId)).sort()).toEqual([owner.id, guest.id].sort());
    expect(notifs[0]).toMatchObject({ category: 'events', title: ev.title });
    expect(emits.filter((e) => e.payload.kind === 'cancelled')).toHaveLength(2);

    const rsvp = await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token)).send({});
    expect(rsvp.status).toBe(400);
    expect(rsvp.body.error.code).toBe('NOT_OPEN');
  });
});

describe('RSVP flow', () => {
  it('404s unknown events and validates status', async () => {
    const { token } = await h.user('ev17');
    const missing = await request(h.app)
      .post(`/api/v1/events/${new mongoose.Types.ObjectId()}/rsvp`)
      .set(h.auth(token))
      .send({});
    expect(missing.status).toBe(404);

    const ev = await createEvent(token);
    const bad = await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(token)).send({ status: 'yes' });
    expect(bad.status).toBe(400);
  });

  it('waitlists past capacity and promotes the first waitlisted user on cancellation', async () => {
    const owner = await h.user('ev18');
    const yasmine = await h.user('ev19', { name: 'Yasmine Haddad' });
    const karim = await h.user('ev20', { name: 'Karim Ouali' });
    const ev = await createEvent(owner.token, { capacity: 2 });

    const a = await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(yasmine.token)).send({});
    expect(a.status).toBe(201);
    expect(a.body.data.status).toBe('going');

    const b = await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(karim.token)).send({});
    expect(b.body.data.status).toBe('waitlist');

    let stored = await EventModel.findById(ev._id).lean();
    expect(stored?.counts).toMatchObject({ going: 2, waitlist: 1 });

    const leave = await request(h.app).delete(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(yasmine.token));
    expect(leave.status).toBe(200);

    stored = await EventModel.findById(ev._id).lean();
    expect(stored?.counts).toMatchObject({ going: 2, waitlist: 0 });
    const promoted = await RsvpModel.findOne({ eventId: ev._id, userId: karim.id }).lean();
    expect(promoted?.status).toBe('going');
    expect(emits).toContainEqual(
      expect.objectContaining({
        room: `user:${karim.id}`,
        payload: expect.objectContaining({ kind: 'waitlist-promoted' })
      })
    );
  });

  it('keeps an already-going attendee going when the event is full', async () => {
    const owner = await h.user('ev21');
    const guest = await h.user('ev22');
    const ev = await createEvent(owner.token, { capacity: 2 });
    await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token)).send({ status: 'going' });

    const again = await request(h.app)
      .post(`/api/v1/events/${ev._id}/rsvp`)
      .set(h.auth(guest.token))
      .send({ status: 'going' });
    expect(again.status).toBe(200);
    expect(again.body.data.status).toBe('going');
    const stored = await EventModel.findById(ev._id).lean();
    expect(stored?.counts).toMatchObject({ going: 2, waitlist: 0 });
  });

  it('moves counters when an attendee changes status', async () => {
    const owner = await h.user('ev23');
    const guest = await h.user('ev24');
    const ev = await createEvent(owner.token);
    await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token)).send({ status: 'going' });
    const res = await request(h.app)
      .post(`/api/v1/events/${ev._id}/rsvp`)
      .set(h.auth(guest.token))
      .send({ status: 'maybe' });
    expect(res.status).toBe(200);
    const stored = await EventModel.findById(ev._id).lean();
    expect(stored?.counts).toMatchObject({ going: 1, maybe: 1 });

    const leave = await request(h.app).delete(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token));
    expect(leave.status).toBe(200);
    const noop = await request(h.app).delete(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token));
    expect(noop.body.data).toEqual({ ok: true });
    expect((await EventModel.findById(ev._id).lean())?.counts?.maybe).toBe(0);
  });

  it('lists attendees with their public profile', async () => {
    const owner = await h.user('ev25', { name: 'Sofiane Benali' });
    const ev = await createEvent(owner.token);
    const res = await request(h.app).get(`/api/v1/events/${ev._id}/attendees`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].user.name).toBe('Sofiane Benali');
    expect(res.body.data[0].user.email).toBeUndefined();
  });
});

describe('announcements', () => {
  it('lets organizers post, fans out to attendees, and lists pinned first', async () => {
    const owner = await h.user('ev26');
    const guest = await h.user('ev27');
    const ev = await createEvent(owner.token);
    await request(h.app).post(`/api/v1/events/${ev._id}/rsvp`).set(h.auth(guest.token)).send({});

    const denied = await request(h.app)
      .post(`/api/v1/events/${ev._id}/announcements`)
      .set(h.auth(guest.token))
      .send({ content: 'Spam' });
    expect(denied.status).toBe(403);

    const invalid = await request(h.app)
      .post(`/api/v1/events/${ev._id}/announcements`)
      .set(h.auth(owner.token))
      .send({ content: '' });
    expect(invalid.status).toBe(400);

    await request(h.app)
      .post(`/api/v1/events/${ev._id}/announcements`)
      .set(h.auth(owner.token))
      .send({ content: 'Doors open at 9h, bring your ID.' })
      .expect(201);
    await request(h.app)
      .post(`/api/v1/events/${ev._id}/announcements`)
      .set(h.auth(owner.token))
      .send({ content: 'Venue: Salle Ibn Khaldoun', pinned: true })
      .expect(201);

    expect(emits.filter((e) => e.payload.kind === 'announcement')).toHaveLength(4);

    const list = await request(h.app).get(`/api/v1/events/${ev._id}/announcements`);
    expect(list.body.data.map((a: { content: string }) => a.content)).toEqual([
      'Venue: Salle Ibn Khaldoun',
      'Doors open at 9h, bring your ID.'
    ]);
    expect(list.body.data[0].author.handle).toBe('amine_ev26');
    expect(await EventAnnouncementModel.countDocuments()).toBe(2);
  });
});

describe('reminders', () => {
  it('fires each reminder window once per event', async () => {
    const owner = await h.user('ev28');
    const guest = await h.user('ev29');
    const tomorrow = await createEvent(owner.token, {
      title: 'Hackathon Annaba',
      startsAt: iso(24 * HOUR),
      endsAt: iso(30 * HOUR)
    });
    const soon = await createEvent(owner.token, {
      title: 'Webinar Tlemcen',
      startsAt: iso(HOUR),
      endsAt: iso(2 * HOUR)
    });
    await createEvent(owner.token, { title: 'Far Away', startsAt: iso(100 * HOUR), endsAt: iso(101 * HOUR) });
    await request(h.app).post(`/api/v1/events/${tomorrow._id}/rsvp`).set(h.auth(guest.token)).send({});

    const { tickReminders } = await import('./reminders');
    const { NotificationModel } = await import('../notifications/notifications.model');
    emits = [];
    await tickReminders();

    const notifs = await NotificationModel.find({ type: 'event_reminder' }).lean();
    expect(notifs).toHaveLength(3);
    expect(emits.map((e) => e.payload.kind).sort()).toEqual(['reminder-1h', 'reminder-24h', 'reminder-24h']);
    expect((await EventModel.findById(tomorrow._id).lean())?.reminderSent).toMatchObject({ '24h': true });
    expect((await EventModel.findById(soon._id).lean())?.reminderSent).toMatchObject({ '1h': true });

    await tickReminders();
    expect(await NotificationModel.countDocuments({ type: 'event_reminder' })).toBe(3);
  });

  it('logs instead of throwing when the tick fails, and the loop starts once', async () => {
    const { tickReminders, startReminderLoop, stopReminderLoop } = await import('./reminders');
    const { logger } = await import('../../config/logger');
    const spy = vi.spyOn(EventModel, 'find').mockImplementationOnce(() => {
      throw new Error('mongo down');
    });
    const errSpy = vi.spyOn(logger, 'error');
    await tickReminders();
    expect(errSpy).toHaveBeenCalled();
    spy.mockRestore();
    errSpy.mockRestore();

    const intervalSpy = vi.spyOn(global, 'setInterval');
    startReminderLoop();
    startReminderLoop();
    expect(intervalSpy).toHaveBeenCalledTimes(1);
    stopReminderLoop();
    stopReminderLoop();
    intervalSpy.mockRestore();
  });
});
