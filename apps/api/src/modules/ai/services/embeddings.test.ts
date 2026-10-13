import { afterEach, describe, expect, it, vi } from 'vitest';
import { cosine, embedBatch, embedText, EMBED_MODEL } from './embeddings';

const ai = vi.hoisted(() => ({ enabled: true, create: vi.fn() }));
vi.mock('./openai', () => ({
  isAIEnabled: () => ai.enabled,
  openai: () => ({ embeddings: { create: ai.create } })
}));
vi.mock('../../../config/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

afterEach(() => {
  ai.enabled = true;
  ai.create.mockReset();
});

describe('embedText', () => {
  it('returns null when AI is off or the text is blank', async () => {
    ai.enabled = false;
    expect(await embedText('Développeur React à Alger')).toBeNull();
    ai.enabled = true;
    expect(await embedText('   ')).toBeNull();
    expect(ai.create).not.toHaveBeenCalled();
  });

  it('truncates input and returns the vector', async () => {
    ai.create.mockResolvedValueOnce({ data: [{ embedding: [0.1, 0.9] }] });
    expect(await embedText('a'.repeat(9000))).toEqual([0.1, 0.9]);
    expect(ai.create).toHaveBeenCalledWith({ model: EMBED_MODEL, input: 'a'.repeat(8000) });
  });

  it('returns null on empty or failed responses', async () => {
    ai.create.mockResolvedValueOnce({ data: [] }).mockRejectedValueOnce(new Error('429'));
    expect(await embedText('Oran')).toBeNull();
    expect(await embedText('Oran')).toBeNull();
  });
});

describe('embedBatch', () => {
  it('maps every text to null when AI is off or the call fails', async () => {
    ai.enabled = false;
    expect(await embedBatch(['Sétif', 'Béjaïa'])).toEqual([null, null]);
    ai.enabled = true;
    ai.create.mockRejectedValueOnce(new Error('timeout'));
    expect(await embedBatch(['Sétif', 'Béjaïa'])).toEqual([null, null]);
  });

  it('returns one vector per text', async () => {
    ai.create.mockResolvedValueOnce({ data: [{ embedding: [1] }, { embedding: [2] }] });
    expect(await embedBatch(['Sétif', 'Béjaïa'])).toEqual([[1], [2]]);
  });
});

describe('cosine', () => {
  it('computes similarity and handles zero vectors and length mismatch', () => {
    expect(cosine([1, 0], [1, 0])).toBe(1);
    expect(cosine([1, 0], [0, 1])).toBe(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
    expect(cosine([3, 4, 99], [3, 4])).toBeCloseTo(1);
  });
});
