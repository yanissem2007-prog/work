import { describe, expect, it } from 'vitest';
import { isLocalDatabase, seedOptions } from './seed-guard';

const LOCAL = 'mongodb://localhost:27017/work';
const ONLINE = 'mongodb+srv://user:p%40ss@cluster0.example.mongodb.net/work?w=majority';
const ask = { uri: ONLINE, reset: false, remote: true, password: 'un-long-secret' };

describe('isLocalDatabase', () => {
  it.each([
    [LOCAL, true],
    ['mongodb://root:secret@mongo:27017/work?authSource=admin', true],
    ['mongodb://127.0.0.1/work', true],
    [ONLINE, false],
    ['mongodb://localhost:27017,db.example.com:27017/work', false],
    ['mongodb://localhost:x@db.example.com/work', false]
  ])('%s → %s', (uri, local) => expect(isLocalDatabase(uri)).toBe(local));
});

describe('seedOptions', () => {
  it('leaves a local database alone', () => {
    expect(seedOptions({ uri: LOCAL, reset: true, remote: false })).toEqual({ reset: true, password: 'password123' });
  });

  it('never erases an online database, nor opens it with the public password', () => {
    expect(() => seedOptions({ ...ask, reset: true })).toThrow(/refused/);
    expect(() => seedOptions({ ...ask, remote: false })).toThrow(/--remote/);
    expect(() => seedOptions({ ...ask, password: undefined })).toThrow(/SEED_PASSWORD/);
    expect(() => seedOptions({ ...ask, password: 'password123' })).toThrow(/SEED_PASSWORD/);
    expect(seedOptions(ask)).toEqual({ reset: false, password: 'un-long-secret' });
  });
});
