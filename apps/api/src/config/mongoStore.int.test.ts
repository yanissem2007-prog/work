import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { KeyValueModel, mongoStore as store } from './mongoStore';

let mongo: MongoMemoryServer;
beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
}, 120_000);
beforeEach(() => store.flushall());
afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const expireNow = (key: string) => KeyValueModel.updateOne({ _id: key }, { expiresAt: new Date(Date.now() - 1000) });

describe('mongoStore', () => {
  it('stores values with an expiry and hides them once expired', async () => {
    await store.set('tok:a', 'amine', 'EX', 60);
    expect(await store.get('tok:a')).toBe('amine');
    expect(await store.ttl('tok:a')).toBeGreaterThan(55);
    await expireNow('tok:a');
    expect(await store.get('tok:a')).toBeNull();
    expect(await store.ttl('tok:a')).toBe(-2);
  });

  it('lists live keys by literal prefix and deletes them', async () => {
    await store.set('refresh:u1:a', '1', 'EX', 60);
    await store.set('refresh:u1:b', '1', 'EX', 60);
    await store.set('refresh:u2:a', '1', 'EX', 60);
    await store.set('refreshXu1:a', '1', 'EX', 60);
    await expireNow('refresh:u1:b');
    expect(await store.keys('refresh:u1:*')).toEqual(['refresh:u1:a']);
    expect(await store.del('refresh:u1:a', 'refresh:u2:a')).toBe(2);
  });

  it('counts, and restarts the count after expiry', async () => {
    expect(await store.incr('rate')).toBe(1);
    expect(await store.ttl('rate')).toBe(-1);
    expect(await store.expire('rate', 3600)).toBe(1);
    expect(await store.incr('rate')).toBe(2);
    await expireNow('rate');
    expect(await store.incr('rate')).toBe(1);
  });

  it('keeps sets without duplicates', async () => {
    expect(await store.sadd('online', 'sara')).toBe(1);
    expect(await store.sadd('online', 'sara')).toBe(0);
    expect(await store.srem('online', 'sara')).toBe(1);
    expect(await store.srem('online', 'sara')).toBe(0);
  });
});
