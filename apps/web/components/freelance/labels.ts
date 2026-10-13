export const GIG_CATEGORIES = ['design', 'development', 'editing', 'writing', 'marketing'] as const;
export type GigCategory = (typeof GIG_CATEGORIES)[number];

export const ORDER_STATUSES = ['pending', 'in_progress', 'delivered', 'completed', 'cancelled'] as const;
export const GIG_STATUSES = ['draft', 'published', 'paused'] as const;
export const PACKAGE_TIERS = ['basic', 'standard', 'premium'] as const;

/** Narrows an API string to a known enum member so it can index a message key. */
export function isOneOf<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}
