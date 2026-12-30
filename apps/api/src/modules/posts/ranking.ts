/**
 * "For you" ranking. Deliberately simple enough to explain to the reader: four
 * signals added together, and the strongest one is shown on the post.
 */
export const REASONS = ['following', 'skills', 'discussed', 'recent'] as const;
export type Reason = (typeof REASONS)[number];

const FOLLOWING_POINTS = 30;
const POINTS_PER_SKILL = 10;
const MAX_SKILL_POINTS = 25;
const MAX_DISCUSSION_POINTS = 25;
const MAX_RECENCY_POINTS = 40;
/** Hours after which a post has lost half of its recency points. */
const HALF_LIFE_HOURS = 24;

export interface Rankable {
  authorId: unknown;
  createdAt: Date;
  tags?: string[] | null;
  content?: string | null;
  stats?: { likes?: number | null; comments?: number | null; reposts?: number | null } | null;
}

export interface Reader {
  following: Set<string>;
  /** Lowercased skills. */
  skills: string[];
}

export function rank(post: Rankable, reader: Reader, now = Date.now()): { score: number; reason: Reason } {
  const tags = new Set((post.tags ?? []).map((t) => t.toLowerCase()));
  const words = new Set((post.content ?? '').toLowerCase().split(/[^\p{L}\p{N}+#.]+/u));
  const shared = reader.skills.filter((s) => tags.has(s) || words.has(s) || words.has(`#${s}`)).length;
  const { likes, comments, reposts } = post.stats ?? {};
  const activity = (likes ?? 0) + 3 * (comments ?? 0) + 2 * (reposts ?? 0);
  const ageHours = Math.max(0, now - post.createdAt.getTime()) / 3_600_000;

  const points: Record<Reason, number> = {
    following: reader.following.has(String(post.authorId)) ? FOLLOWING_POINTS : 0,
    skills: Math.min(MAX_SKILL_POINTS, shared * POINTS_PER_SKILL),
    // Logarithmic: the hundredth like counts far less than the first.
    discussed: Math.min(MAX_DISCUSSION_POINTS, 6 * Math.log2(1 + activity)),
    recent: MAX_RECENCY_POINTS * 0.5 ** (ageHours / HALF_LIFE_HOURS)
  };
  const personal = (['following', 'skills'] as const).find((r) => points[r] > 0);
  return {
    score: Object.values(points).reduce((a, b) => a + b, 0),
    reason: personal ?? (points.discussed > points.recent ? 'discussed' : 'recent')
  };
}
