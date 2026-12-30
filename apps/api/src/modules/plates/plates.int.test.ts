import { expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();
const series = `1${String(new Date().getUTCFullYear()).slice(-2)}`;
const claim = (token: string, wilaya: string) =>
  request(h.app).post('/api/v1/plates').set(h.auth(token)).send({ wilaya });

it('issues consecutive serials per wilaya, once per member', async () => {
  const [a, b, c] = [await h.user('a'), await h.user('b'), await h.user('c')];
  const first = await claim(a.token, '31');
  expect(first.status).toBe(201);
  expect(first.body.data).toEqual({ serial: 1, series, wilaya: '31' });
  expect((await claim(b.token, '31')).body.data.serial).toBe(2);
  expect((await claim(c.token, '16')).body.data.serial).toBe(1);

  const again = await claim(a.token, '16');
  expect(again.status).toBe(200);
  expect(again.body.data).toEqual(first.body.data);
});

it('never issues the same number twice, even at the same instant', async () => {
  const users = await Promise.all(['p', 'q', 'r', 's'].map((n) => h.user(n)));
  const plates = await Promise.all(users.map((u) => claim(u.token, '25')));
  expect(new Set(plates.map((p) => p.body.data.serial)).size).toBe(4);

  const twice = await h.user('twice');
  const both = await Promise.all([claim(twice.token, '19'), claim(twice.token, '19')]);
  expect(both[0].body.data).toEqual(both[1].body.data);
});

it('finds a member by plate and shows it on their profile', async () => {
  const u = await h.user('owner');
  await claim(u.token, '31');
  const found = await request(h.app).get(`/api/v1/plates/00001-${series}-31`);
  expect(found.body.data).toMatchObject({ handle: u.handle, number: `00001 ${series} 31` });
  expect(found.body.data).not.toHaveProperty('email');
  expect((await request(h.app).get(`/api/v1/users/${u.handle}`)).body.data.plate.serial).toBe(1);
  expect((await request(h.app).get('/api/v1/plates/99999-126-31')).status).toBe(404);
  expect((await request(h.app).get('/api/v1/plates/hello')).status).toBe(400);
});

it('refuses unknown wilayas and visitors', async () => {
  const u = await h.user('z');
  expect((await claim(u.token, '00')).status).toBe(400);
  expect((await request(h.app).post('/api/v1/plates').send({ wilaya: '16' })).status).toBe(401);
});
