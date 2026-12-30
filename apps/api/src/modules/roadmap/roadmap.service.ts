import crypto from 'crypto';
import { z } from 'zod';
import { data, generate, type Language } from '../ai/services/generate';
import { UserModel } from '../auth/auth.model';

const StepZ = z.object({
  id: z.string().optional(),
  title: z.string(),
  description: z.string().optional(),
  kind: z.enum(['skill', 'project', 'resource', 'milestone']).default('skill'),
  durationWeeks: z.number().int().min(1).max(26).default(1),
  resources: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().optional(),
        type: z.string().optional()
      })
    )
    .optional()
});

const PhaseZ = z.object({
  id: z.string().optional(),
  title: z.string(),
  summary: z.string().optional(),
  weeks: z.number().int().min(1).max(52).default(4),
  skills: z.array(z.string()).default([]),
  steps: z.array(StepZ).min(2).max(10)
});

const RoadmapZ = z.object({
  title: z.string(),
  summary: z.string(),
  totalWeeks: z.number().int().min(1).max(208),
  phases: z.array(PhaseZ).min(3).max(8),
  finalProject: z.string().optional(),
  careerPaths: z.array(z.string()).max(6).optional()
});

export type Roadmap = z.infer<typeof RoadmapZ>;

const SYSTEM = `
You generate concrete, actionable learning roadmaps. You are blunt, specific, opinionated.

RULES
- 4–6 phases, 3–8 steps per phase, no fluff.
- Each step has measurable scope, realistic durationWeeks.
- Resources should be real and well-known (no invented links — leave url blank if unsure).
- End with a portfolio-grade final project that ties everything together.
- Adapt difficulty + total length to the level field.
`.trim();

export async function generateRoadmap(input: {
  userId: string;
  goal: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  hoursPerWeek?: number;
  language: Language;
}): Promise<Roadmap> {
  const user = await UserModel.findById(input.userId).select('skills headline').lean();
  const prompt = `
USER CONTEXT
- Current skills: ${(user?.skills as string[] | undefined)?.join(', ') || '—'}
- Headline: ${user?.headline ?? '—'}
- Level: ${input.level}
- Hours/week available: ${input.hoursPerWeek ?? 10}

GOAL: ${data(input.goal)}

Return JSON exactly matching:
{
  "title": string,
  "summary": string,
  "totalWeeks": number,
  "phases": [{
    "title": string,
    "summary": string,
    "weeks": number,
    "skills": string[],
    "steps": [{
      "title": string,
      "description": string,
      "kind": "skill" | "project" | "resource" | "milestone",
      "durationWeeks": number,
      "resources": [{ "title": string, "url"?: string, "type"?: string }]
    }]
  }],
  "finalProject": string,
  "careerPaths": string[]
}
`.trim();

  return addIds(await generate(RoadmapZ, { system: SYSTEM, prompt, language: input.language, temperature: 0.5 }));
}

function addIds(rm: Roadmap): Roadmap {
  return {
    ...rm,
    phases: rm.phases.map((p) => ({
      ...p,
      id: p.id ?? crypto.randomUUID(),
      steps: p.steps.map((s) => ({ ...s, id: s.id ?? crypto.randomUUID() }))
    }))
  };
}

interface ProgressSource {
  phases?: ReadonlyArray<{ steps?: ReadonlyArray<object> | null }> | null;
}

export function progressOf(roadmap: ProgressSource): { stepsTotal: number; stepsDone: number } {
  let total = 0;
  let done = 0;
  for (const p of roadmap.phases ?? []) {
    for (const s of p.steps ?? []) {
      total++;
      if ('done' in s && s.done) done++;
    }
  }
  return { stepsTotal: total, stepsDone: done };
}
