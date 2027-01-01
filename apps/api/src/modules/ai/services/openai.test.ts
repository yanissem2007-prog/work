import { afterEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ OPENAI_API_KEY: undefined as string | undefined, OPENAI_BASE_URL: '' }));
vi.mock('../../../config/env', () => ({ env }));
vi.mock('../../../config/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() } }));

afterEach(() => {
  vi.resetModules();
  env.OPENAI_API_KEY = undefined;
  env.OPENAI_BASE_URL = '';
});

describe('openai client factory', () => {
  it('stays disabled without an API key and warns about stub mode', async () => {
    const { openai, isAIEnabled } = await import('./openai');
    const { logger } = await import('../../../config/logger');
    expect(openai()).toBeNull();
    expect(isAIEnabled()).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('stub mode'));
  });

  it('builds one cached client pointed at the configured provider', async () => {
    env.OPENAI_API_KEY = 'sk-test-dz';
    env.OPENAI_BASE_URL = 'https://api.groq.example/openai/v1';
    const { openai, isAIEnabled } = await import('./openai');
    const client = openai();
    expect(client).not.toBeNull();
    expect(client?.baseURL).toBe('https://api.groq.example/openai/v1');
    expect(openai()).toBe(client);
    expect(isAIEnabled()).toBe(true);
  });

  it('reads the model name from AI_MODEL', async () => {
    const previous = process.env.AI_MODEL;
    process.env.AI_MODEL = 'qwen/qwen3.8-27b';
    const { MODEL } = await import('./openai');
    expect(MODEL).toBe('qwen/qwen3.8-27b');
    vi.resetModules();
    process.env.AI_MODEL = 'llama-3.3-70b-versatile';
    expect((await import('./openai')).MODEL).toBe('openai/gpt-oss-120b');
    if (previous === undefined) delete process.env.AI_MODEL;
    else process.env.AI_MODEL = previous;
  });
});
