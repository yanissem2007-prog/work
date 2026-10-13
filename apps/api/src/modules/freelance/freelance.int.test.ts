import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { useTestApp } from '../../test/harness';
import { GigModel, OrderModel } from './freelance.model';

vi.mock('../ai/services/openai', () => ({
  MODEL: 'test-model',
  isAIEnabled: () => false,
  openai: () => null
}));

const h = useTestApp();

const basePackages = [
  { tier: 'basic', title: 'Logo simple', price: 40, deliveryDays: 5, currency: 'USD' },
  { tier: 'premium', title: 'Identité complète', price: 250, deliveryDays: 12, revisions: 3 }
];

function gigBody(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Logo design inspired by Kabyle patterns',
    category: 'design',
    description: 'I design modern logos for Algerian startups, mixing Amazigh motifs with clean geometry.',
    skills: ['Figma', 'Illustrator'],
    tags: ['logo', 'branding'],
    packages: basePackages,
    ...overrides
  };
}

async function createGig(token: string, overrides: Record<string, unknown> = {}) {
  const res = await request(h.app).post('/api/v1/freelance/gigs').set(h.auth(token)).send(gigBody(overrides));
  expect(res.status).toBe(201);
  return res.body.data as { _id: string; slug: string };
}

async function order(token: string, gigId: string, tier = 'basic') {
  return request(h.app)
    .post(`/api/v1/freelance/gigs/${gigId}/order`)
    .set(h.auth(token))
    .send({ tier, brief: 'Logo pour ma pâtisserie à Tizi Ouzou' });
}

describe('gigs', () => {
  it('requires auth and validates the payload', async () => {
    expect((await request(h.app).post('/api/v1/freelance/gigs').send(gigBody())).status).toBe(401);
    const { token } = await h.user('fl1');
    const res = await request(h.app)
      .post('/api/v1/freelance/gigs')
      .set(h.auth(token))
      .send(gigBody({ description: 'too short', packages: [] }));
    expect(res.status).toBe(400);
  });

  it('creates a published gig with derived price and delivery, deduping slugs', async () => {
    const { token, id } = await h.user('fl2');
    const gig = await createGig(token);
    const twin = await createGig(token);
    expect(twin.slug).toBe(`${gig.slug}-2`);

    const stored = await GigModel.findById(gig._id).lean();
    expect(stored).toMatchObject({ status: 'published', priceFrom: 40, deliveryFastest: 5 });
    expect(String(stored?.sellerId)).toBe(id);

    const mine = await request(h.app).get('/api/v1/freelance/gigs/mine').set(h.auth(token));
    expect(mine.body.data).toHaveLength(2);
  });

  it('browses with category, price, skills and sort filters', async () => {
    const seller = await h.user('fl3', { name: 'Lina Messaoudi' });
    const cheap = await createGig(seller.token, {
      title: 'Montage vidéo pour YouTubeurs DZ',
      category: 'editing',
      skills: ['Premiere'],
      packages: [{ tier: 'basic', title: 'Short', price: 15, deliveryDays: 2 }]
    });
    const pricey = await createGig(seller.token);
    await GigModel.updateOne({ _id: pricey._id }, { $set: { 'rating.avg': 4.9 } });

    const list = async (qs: string) =>
      (await request(h.app).get(`/api/v1/freelance/gigs?${qs}`)).body.data.map((g: { _id: string }) => g._id);

    expect(await list('')).toEqual([pricey._id, cheap._id]);
    expect(await list('category=editing')).toEqual([cheap._id]);
    expect(await list('maxPrice=20')).toEqual([cheap._id]);
    expect(await list('skills=Figma')).toEqual([pricey._id]);
    expect(await list('sort=price')).toEqual([cheap._id, pricey._id]);
    expect(await list('sort=delivery')).toEqual([cheap._id, pricey._id]);
    expect(await list('sort=rating')).toEqual([pricey._id, cheap._id]);

    await GigModel.syncIndexes();
    expect(await list('q=youtubeurs')).toEqual([cheap._id]);

    const res = await request(h.app).get('/api/v1/freelance/gigs');
    expect(res.body.data[0].seller.name).toBe('Lina Messaoudi');
  });

  it('shows detail by id or slug, counting views, and 404s unknown gigs', async () => {
    const { token } = await h.user('fl4');
    const gig = await createGig(token);
    await request(h.app).get(`/api/v1/freelance/gigs/${gig._id}`).expect(200);
    const bySlug = await request(h.app).get(`/api/v1/freelance/gigs/${gig.slug}`);
    expect(bySlug.body.data.stats.views).toBe(2);
    expect(bySlug.body.data.seller.handle).toBe('amine_fl4');
    expect(bySlug.body.data.reviews).toEqual([]);

    const missing = await request(h.app).get(`/api/v1/freelance/gigs/${new mongoose.Types.ObjectId()}`);
    expect(missing.status).toBe(404);
  });

  it('only lets the seller edit or delete their gig', async () => {
    const owner = await h.user('fl5');
    const other = await h.user('fl6');
    const gig = await createGig(owner.token);

    const foreign = await request(h.app)
      .patch(`/api/v1/freelance/gigs/${gig._id}`)
      .set(h.auth(other.token))
      .send({ status: 'paused' });
    expect(foreign.status).toBe(404);

    const res = await request(h.app)
      .patch(`/api/v1/freelance/gigs/${gig._id}`)
      .set(h.auth(owner.token))
      .send({ status: 'paused', packages: [{ tier: 'standard', title: 'Pack', price: 90, deliveryDays: 3 }] });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'paused', priceFrom: 90, deliveryFastest: 3 });

    await request(h.app).delete(`/api/v1/freelance/gigs/${gig._id}`).set(h.auth(other.token)).expect(200);
    expect(await GigModel.exists({ _id: gig._id })).not.toBeNull();
    await request(h.app).delete(`/api/v1/freelance/gigs/${gig._id}`).set(h.auth(owner.token)).expect(200);
    expect(await GigModel.exists({ _id: gig._id })).toBeNull();
  });
});

describe('orders', () => {
  it('rejects self-orders, missing tiers and unpublished gigs', async () => {
    const seller = await h.user('fl7');
    const buyer = await h.user('fl8');
    const gig = await createGig(seller.token);

    expect((await order(seller.token, gig._id)).body.error.code).toBe('SELF');
    expect((await order(buyer.token, gig._id, 'standard')).body.error.code).toBe('INVALID_TIER');
    expect((await order(buyer.token, gig._id, 'gold')).status).toBe(400);

    await GigModel.updateOne({ _id: gig._id }, { $set: { status: 'paused' } });
    expect((await order(buyer.token, gig._id)).status).toBe(404);
  });

  it('runs the full order lifecycle: order → deliver → complete → review', async () => {
    const seller = await h.user('fl9', { name: 'Rania Cherif' });
    const buyer = await h.user('fl10', { name: 'Mehdi Kaci' });
    const gig = await createGig(seller.token);

    const placed = await order(buyer.token, gig._id, 'premium');
    expect(placed.status).toBe(201);
    expect(placed.body.data).toMatchObject({ status: 'in_progress', price: 250, deliveryDays: 12, revisions: 3 });
    expect(placed.body.data.chatRoomId).toBeTruthy();
    const orderId = placed.body.data._id as string;

    const second = await order(buyer.token, gig._id);
    expect(second.body.data.chatRoomId).toBe(placed.body.data.chatRoomId);

    const asBuyer = await request(h.app).get('/api/v1/freelance/orders').set(h.auth(buyer.token));
    expect(asBuyer.body.data).toHaveLength(2);
    expect(asBuyer.body.data[0].gig.slug).toBe(gig.slug);
    const asSeller = await request(h.app).get('/api/v1/freelance/orders?role=seller').set(h.auth(seller.token));
    expect(asSeller.body.data).toHaveLength(2);

    const early = await request(h.app).post(`/api/v1/freelance/orders/${orderId}/complete`).set(h.auth(buyer.token));
    expect(early.body.error.code).toBe('NOT_DELIVERED');

    const notMine = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/deliver`)
      .set(h.auth(buyer.token))
      .send({ url: 'https://drive.example.dz/logo.zip' });
    expect(notMine.status).toBe(404);

    const badUrl = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/deliver`)
      .set(h.auth(seller.token))
      .send({ url: 'not a url' });
    expect(badUrl.status).toBe(400);

    const delivered = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/deliver`)
      .set(h.auth(seller.token))
      .send({ url: 'https://drive.example.dz/logo.zip', name: 'logo.zip' });
    expect(delivered.body.data.status).toBe('delivered');
    expect(delivered.body.data.deliverables).toHaveLength(1);

    const reviewEarly = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/review`)
      .set(h.auth(buyer.token))
      .send({ rating: 5 });
    expect(reviewEarly.body.error.code).toBe('NOT_REVIEWABLE');

    const done = await request(h.app).post(`/api/v1/freelance/orders/${orderId}/complete`).set(h.auth(buyer.token));
    expect(done.body.data.status).toBe('completed');
    expect(done.body.data.completedAt).toBeTruthy();

    const invalidReview = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/review`)
      .set(h.auth(buyer.token))
      .send({ rating: 9 });
    expect(invalidReview.status).toBe(400);

    const review = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/review`)
      .set(h.auth(buyer.token))
      .send({ rating: 4, comment: 'Travail soigné, merci !', breakdown: { communication: 5, quality: 4, value: 4 } });
    expect(review.status).toBe(201);

    const dup = await request(h.app)
      .post(`/api/v1/freelance/orders/${orderId}/review`)
      .set(h.auth(buyer.token))
      .send({ rating: 5 });
    expect(dup.status).toBe(409);

    const stored = await GigModel.findById(gig._id).lean();
    expect(stored?.rating).toMatchObject({ avg: 4, count: 1 });
    expect(stored?.stats).toMatchObject({ orders: 2, activeOrders: 1 });

    const detail = await request(h.app).get(`/api/v1/freelance/gigs/${gig._id}`);
    expect(detail.body.data.reviews[0].buyer.name).toBe('Mehdi Kaci');

    const analytics = await request(h.app).get('/api/v1/freelance/analytics').set(h.auth(seller.token));
    expect(analytics.body.data).toMatchObject({
      gigCount: 1,
      publishedCount: 1,
      orders: 2,
      revenue: 250,
      ordersByStatus: { completed: 1, in_progress: 1 },
      rating: { avg: 4, count: 1 }
    });
  });

  it('lets either party cancel an open order but not a finished one', async () => {
    const seller = await h.user('fl11');
    const buyer = await h.user('fl12');
    const stranger = await h.user('fl13');
    const gig = await createGig(seller.token);
    const placed = await order(buyer.token, gig._id);
    const id = placed.body.data._id as string;

    expect(
      (await request(h.app).post(`/api/v1/freelance/orders/${id}/cancel`).set(h.auth(stranger.token))).status
    ).toBe(404);
    const cancelled = await request(h.app).post(`/api/v1/freelance/orders/${id}/cancel`).set(h.auth(seller.token));
    expect(cancelled.body.data.status).toBe('cancelled');
    const again = await request(h.app).post(`/api/v1/freelance/orders/${id}/cancel`).set(h.auth(buyer.token));
    expect(again.body.error.code).toBe('INVALID');
    expect((await GigModel.findById(gig._id).lean())?.stats?.activeOrders).toBe(0);
  });

  it('refuses to deliver a cancelled order', async () => {
    const seller = await h.user('fl14');
    const buyer = await h.user('fl15');
    const gig = await createGig(seller.token);
    const placed = await order(buyer.token, gig._id);
    const id = placed.body.data._id as string;
    await request(h.app).post(`/api/v1/freelance/orders/${id}/cancel`).set(h.auth(buyer.token)).expect(200);

    const res = await request(h.app)
      .post(`/api/v1/freelance/orders/${id}/deliver`)
      .set(h.auth(seller.token))
      .send({ url: 'https://drive.example.dz/late.zip' });
    expect(res.status).toBe(400);
    expect((await OrderModel.findById(id).lean())?.status).toBe('cancelled');
  });

  it('returns empty analytics for a new seller', async () => {
    const { token } = await h.user('fl16');
    const res = await request(h.app).get('/api/v1/freelance/analytics').set(h.auth(token));
    expect(res.body.data).toEqual({
      gigCount: 0,
      publishedCount: 0,
      views: 0,
      orders: 0,
      revenue: 0,
      ordersByStatus: {},
      rating: { avg: 0, count: 0 }
    });
  });
});
