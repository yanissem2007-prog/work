import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';
import { CommunityModel } from '../communities/communities.model';

const h = useTestApp();
const HOUR = 3_600_000;
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString();

const fair = { title: 'Salon des stages', type: 'career-fair', hostType: 'university', online: false };

async function host(token: string, body: Record<string, unknown> = {}) {
  return request(h.app)
    .post('/api/v1/events')
    .set('authorization', `Bearer ${token}`)
    .send({ ...fair, startsAt: at(24), endsAt: at(30), ...body });
}

describe('universities', () => {
  it('shows the institution with its communities, events and student count', async () => {
    const uni = await h.user('uni', { role: 'university', universityName: 'Université de Béjaïa' });
    await h.user('s1', { universityName: 'universite de bejaia' });
    await h.user('s2', { universityName: 'USTHB' });
    await CommunityModel.create([
      { slug: 'club-info', name: 'Club Info', ownerId: uni.id },
      { slug: 'bureau', name: 'Bureau', ownerId: uni.id, visibility: 'private' }
    ]);
    expect((await host(uni.token)).status).toBe(201);

    const page = (await request(h.app).get('/api/v1/universities/amine_uni')).body.data;
    expect(page).toMatchObject({ universityName: 'Université de Béjaïa', students: 1 });
    expect(page.communities.map((c: { slug: string }) => c.slug)).toEqual(['club-info']);
    expect(page.events).toHaveLength(1);
    expect(JSON.stringify(page)).not.toContain('@work.dz');

    const list = (await request(h.app).get('/api/v1/universities')).body.data;
    expect(list.map((u: { handle: string }) => u.handle)).toEqual(['amine_uni']);
    expect((await request(h.app).get('/api/v1/universities/amine_s1')).status).toBe(404);
  });

  it('lets nobody else publish under the name of a university', async () => {
    const student = await h.user('s3');
    expect((await host(student.token)).status).toBe(403);

    const own = await host(student.token, { hostType: 'user' });
    expect(own.status).toBe(201);
    const moved = await request(h.app)
      .patch(`/api/v1/events/${own.body.data._id}`)
      .set('authorization', `Bearer ${student.token}`)
      .send({ hostType: 'university', title: 'Salon déplacé' });
    expect(moved.body.data).toMatchObject({ hostType: 'user', title: 'Salon déplacé' });
  });

  it('refuses an event that ends before it starts', async () => {
    const uni = await h.user('uni2', { role: 'university', universityName: 'ESI' });
    expect((await host(uni.token, { endsAt: at(1) })).status).toBe(400);
  });
});
