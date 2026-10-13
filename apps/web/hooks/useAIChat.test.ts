import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAIChat } from './useAIChat';

vi.mock('next-intl', () => ({ useLocale: () => 'fr', useTranslations: () => (k: string) => k }));

/** Builds a fetch Response streaming the given server-sent events. */
function sse(events: object[]): Response {
  const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('') + 'data: not-json\n\n';
  const bytes = new TextEncoder().encode(body);
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(bytes);
      c.close();
    }
  });
  return { ok: true, status: 200, body: stream } as unknown as Response;
}

describe('useAIChat', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('streams deltas and tool results into the assistant message', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        sse([
          { type: 'delta', value: 'Bonjour ' },
          { type: 'delta', value: 'Amine' },
          { type: 'tool', name: 'search_jobs', result: [{ title: 'Développeur' }] },
          { type: 'done' }
        ])
      );
    vi.stubGlobal('fetch', fetchMock);
    const onDone = vi.fn();
    const { result } = renderHook(() => useAIChat({ onDone }));

    await act(() => result.current.send('  Salut  '));

    await waitFor(() => expect(result.current.streaming).toBe(false));
    const [user, assistant] = result.current.messages;
    expect(user).toEqual({ role: 'user', content: 'Salut' });
    expect(assistant.content).toBe('Bonjour Amine');
    expect(assistant.tools).toEqual([{ name: 'search_jobs', result: [{ title: 'Développeur' }] }]);
    expect(onDone).toHaveBeenCalled();
    expect(fetchMock.mock.calls[0][1].headers['X-Locale']).toBe('fr');
  });

  it('ignores blank prompts', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAIChat());
    await act(() => result.current.send('   '));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('replaces the reply with an error message when the request fails, and clears', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 500 })));
    const { result } = renderHook(() => useAIChat());
    await act(() => result.current.send('Salut'));
    expect(result.current.messages[1].role).toBe('assistant');
    expect(result.current.messages[1].content).toBe('streamError');
    act(() => result.current.clear());
    expect(result.current.messages).toEqual([]);
  });

  it('stays silent when the user aborts', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    const { result } = renderHook(() => useAIChat());
    await act(() => result.current.send('Salut'));
    act(() => result.current.stop());
    expect(result.current.messages[1].content).toBe('');
  });
});
