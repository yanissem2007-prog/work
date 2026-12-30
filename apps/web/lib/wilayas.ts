/** The dataset lives in packages/types so the API and the site can never disagree. */
export {
  WILAYAS,
  distanceKm,
  formatPlate,
  getWilaya,
  isWilayaCode,
  wilayaFromLocation,
  wilayaName,
  wilayasWithin,
  type MemberPlate,
  type Wilaya
} from '@work/types/wilayas';

import { distanceKm } from '@work/types/wilayas';

/** The wilayas nearest to `code` among `candidates`, with their distance. */
export function nearest(code: string, candidates: string[], limit = 3): Array<{ code: string; km: number }> {
  return candidates
    .filter((c) => c !== code)
    .map((c) => ({ code: c, km: distanceKm(code, c) ?? Infinity }))
    .sort((a, b) => a.km - b.km)
    .slice(0, limit);
}
