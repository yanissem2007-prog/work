import { z } from 'zod';
import { aiAccess } from '../ai/access';
import { data, generate, type Language } from '../ai/services/generate';
import { UserModel } from '../auth/auth.model';
import { PROJECT_KINDS, PROJECT_DIFFICULTIES, type ProjectKind } from './projects.model';

const IdeaZ = z.object({
  kind: z.enum(PROJECT_KINDS),
  title: z.string(),
  summary: z.string(),
  why: z.string().optional(),
  stack: z.array(z.string()).max(10),
  skills: z.array(z.string()).max(10),
  difficulty: z.enum(PROJECT_DIFFICULTIES).default('medium'),
  estimatedWeeks: z.number().int().min(1).max(26).default(2),
  deliverables: z.array(z.string()).max(8).optional(),
  nextSteps: z.array(z.string()).max(6).optional()
});

const BatchZ = z.object({ ideas: z.array(IdeaZ).min(3).max(8) });
export type Idea = z.infer<typeof IdeaZ>;

const TONES: Record<ProjectKind, string> = {
  portfolio: 'oklch(72% 0.2 264)',
  github: 'oklch(78% 0.06 0)',
  startup: 'oklch(70% 0.24 340)',
  challenge: 'oklch(78% 0.22 142)',
  realworld: 'oklch(75% 0.22 50)'
};

const SYSTEM = `
You generate project ideas tailored to a developer's profile.
Each idea must be specific, buildable, and tied to a clear outcome.
No generic CRUD apps.
`.trim();

export async function generateIdeas(input: {
  userId: string;
  goal?: string;
  kinds?: ProjectKind[];
  count?: number;
  language: Language;
}): Promise<Idea[]> {
  const count = Math.min(8, Math.max(3, input.count ?? 6));
  const { readProfile } = await aiAccess(input.userId);
  const user = readProfile ? await UserModel.findById(input.userId).select('skills role headline').lean() : null;
  const kinds = input.kinds?.length ? input.kinds : [...PROJECT_KINDS];

  const prompt = `
USER
- Role: ${user?.role ?? '—'}
- Headline: ${data(user?.headline ?? '—')}
- Skills: ${data((user?.skills as string[] | undefined)?.join(', ') ?? '—')}
- Career goal: ${data(input.goal ?? '—')}

Generate ${count} project ideas across these kinds (mix freely): ${kinds.join(', ')}.

For each idea, return JSON matching:
{ ideas: [{
  kind: ${kinds.map((k) => `"${k}"`).join(' | ')},
  title: string,
  summary: string,          // 1–2 sentences
  why: string,              // 1 sentence — why it boosts their career
  stack: string[],          // 3–8 specific technologies
  skills: string[],         // 3–6 skills to learn
  difficulty: "easy"|"medium"|"hard"|"extreme",
  estimatedWeeks: number,
  deliverables: string[],   // 2–5 concrete artifacts
  nextSteps: string[]       // 3–5 first-week actions
}]}
`.trim();

  const { ideas } = await generate(BatchZ, { system: SYSTEM, prompt, language: input.language, temperature: 0.7 });
  return ideas;
}

export function toneOf(kind: ProjectKind): string {
  return TONES[kind];
}
