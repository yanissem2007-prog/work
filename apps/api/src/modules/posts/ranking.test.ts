import { describe, expect, it } from 'vitest';
import { rank } from './ranking';

const now = Date.UTC(2026, 11, 30);
const hoursAgo = (n: number) => new Date(now - n * 3_600_000);
const post = (over = {}) => ({ authorId: 'x', createdAt: hoursAgo(1), content: 'Bonjour', tags: [], ...over });
const reader = { following: new Set(['ami']), skills: ['react', 'c++'] };

describe('"For you" ranking', () => {
  it('puts people you follow and your skills ahead of a newer unrelated post', () => {
    const plain = rank(post(), reader, now);
    const friend = rank(post({ authorId: 'ami', createdAt: hoursAgo(10) }), reader, now);
    const skill = rank(post({ content: 'Je cherche un stage React et C++', createdAt: hoursAgo(6) }), reader, now);
    expect(plain.reason).toBe('recent');
    expect(friend).toMatchObject({ reason: 'following' });
    expect(skill).toMatchObject({ reason: 'skills' });
    expect(friend.score).toBeGreaterThan(plain.score);
    expect(skill.score).toBeGreaterThan(plain.score);
  });

  it('does not let popularity win for ever', () => {
    const viral = rank(post({ createdAt: hoursAgo(24 * 20), stats: { likes: 100_000 } }), reader, now);
    expect(viral.reason).toBe('discussed');
    expect(viral.score).toBeLessThan(rank(post({ authorId: 'ami' }), reader, now).score);
  });
});
