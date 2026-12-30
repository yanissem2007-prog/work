import { afterEach, expect, it, vi } from 'vitest';
import { countsOf, readJobs, readOverview } from './market';

afterEach(() => vi.unstubAllGlobals());

const overview = { total: 3, remote: 1, wilayas: [{ code: '31', openJobs: 2, medianSalary: 90000 }] };
const answer = (body: unknown, ok = true) => vi.fn().mockResolvedValue({ ok, json: async () => body });

it('turns the overview into counts per wilaya', () => {
  expect(countsOf(overview)).toEqual({ '31': 2 });
  expect(countsOf(null)).toBeUndefined();
});

it('reads through the cache of the web server', async () => {
  const fetchMock = answer({ data: overview });
  vi.stubGlobal('fetch', fetchMock);
  expect(await readOverview()).toEqual(overview);
  expect(fetchMock.mock.calls[0][1].next).toEqual({ revalidate: 300 });

  await readJobs('31', 4);
  expect(fetchMock.mock.calls[1][0]).toMatch(/\/jobs\?wilaya=31&limit=4$/);
});

it('gives null, not a crash, when the API is asleep or failing', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timed out', 'TimeoutError')));
  expect(await readOverview()).toBeNull();
  vi.stubGlobal('fetch', answer({}, false));
  expect(await readOverview()).toBeNull();
});
