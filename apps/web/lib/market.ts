import type { Job } from '@work/types';

/** GET /wilayas */
export interface MarketOverview {
  total: number;
  remote: number;
  wilayas: Array<{ code: string; openJobs: number; medianSalary: number | null }>;
}

export const countsOf = (overview?: MarketOverview | null): Record<string, number> | undefined =>
  overview ? Object.fromEntries(overview.wilayas.map((w) => [w.code, w.openJobs])) : undefined;

const UPSTREAM = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/**
 * Server-side read for the public page. Next keeps the last good answer and
 * refreshes it behind the scenes, so visitors see the map at once even when
 * the free API host is asleep. Null only if it has never answered.
 */
async function read<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${UPSTREAM}${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(4_000) });
    if (!res.ok) return null;
    return ((await res.json()) as { data: T }).data;
  } catch {
    return null;
  }
}

export const readOverview = () => read<MarketOverview>('/wilayas');
export const readJobs = (wilaya: string, limit: number) => read<Job[]>(`/jobs?wilaya=${wilaya}&limit=${limit}`);
