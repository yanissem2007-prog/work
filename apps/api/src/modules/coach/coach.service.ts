import crypto from 'crypto';
import { z } from 'zod';
import { aiAccess } from '../ai/access';
import { data, generate, type Language } from '../ai/services/generate';
import { UserModel } from '../auth/auth.model';
import type { CoachFocus } from './coach.model';

const PlanZ = z.object({
  summary: z.string(),
  plan: z
    .array(
      z.object({
        title: z.string(),
        action: z.string().optional(),
        weekOffset: z.number().int().min(0).max(52).default(1)
      })
    )
    .min(3)
    .max(10),
  insights: z.array(z.string()).max(5)
});

export type CoachPlan = z.infer<typeof PlanZ>;

const FOCUS_PROMPT: Record<CoachFocus, string> = {
  career: 'Career improvement: positioning, role progression, comp negotiation, network strategy.',
  learning: 'Learning plan: skills to build, resources, sequencing, weekly cadence.',
  profile: 'Profile optimization: CV, LinkedIn-style headline, projects, signal density.',
  tech: 'Technology choice: which stack/role to commit to and why, given market + user fit.',
  interview: 'Interview prep: company target list, mock sessions, story bank, follow-ups.'
};

const SYSTEM = `
You are a career coach for people working or studying in Algeria.
Tone: direct, specific, kind. No fluff.
Every plan step must be measurable and finishable in 1–4 weeks.
`.trim();

export async function generatePlan(input: {
  userId: string;
  focus: CoachFocus;
  goal: string;
  horizonWeeks: number;
  language: Language;
}): Promise<CoachPlan> {
  const { readProfile } = await aiAccess(input.userId);
  const user = readProfile
    ? await UserModel.findById(input.userId).select('role headline skills location').lean()
    : null;

  const prompt = `
FOCUS: ${FOCUS_PROMPT[input.focus]}
GOAL: ${data(input.goal)}
HORIZON: ${input.horizonWeeks} weeks

USER
${data(
  [
    `Role: ${user?.role ?? '—'}`,
    `Headline: ${user?.headline ?? '—'}`,
    `Skills: ${(user?.skills as string[] | undefined)?.join(', ') ?? '—'}`
  ].join('\n')
)}

Return JSON:
{
  "summary": string,                   // 2 sentences, framing the path
  "plan": [{                           // 3–10 steps
    "title": string,
    "action": string,                  // one concrete weekly action
    "weekOffset": number               // weeks from now this step is due
  }],
  "insights": string[]                 // 2–5 punchy advisory bullets
}
`.trim();

  return generate(PlanZ, { system: SYSTEM, prompt, language: input.language, temperature: 0.55 });
}

const InsightZ = z.object({ insight: z.string().trim().min(1).max(800) });

export async function generateCheckInInsight(input: {
  goal: string;
  focus: CoachFocus;
  recent: { mood?: string; win?: string; block?: string; next?: string };
  language: Language;
}): Promise<string> {
  const { insight } = await generate(InsightZ, {
    system: 'You are a kind, sharp career coach.',
    language: input.language,
    temperature: 0.5,
    prompt: `
Focus: ${input.focus}
${data(
  [
    `Goal: ${input.goal}`,
    `Mood: ${input.recent.mood ?? '—'}`,
    `Win this week: ${input.recent.win ?? '—'}`,
    `What blocked them: ${input.recent.block ?? '—'}`,
    `Next step planned: ${input.recent.next ?? '—'}`
  ].join('\n')
)}

Give one specific next action, then one sentence of encouragement. Two sentences at most.
Return JSON: { "insight": string }`.trim()
  });
  return insight;
}

export function nextDueAt(weekOffset: number, base = new Date()): Date {
  return new Date(base.getTime() + weekOffset * 7 * 86_400_000);
}

export function addIds(
  plan: CoachPlan
): CoachPlan & { plan: Array<CoachPlan['plan'][number] & { id: string; due: Date; done: boolean }> } {
  const now = new Date();
  return {
    ...plan,
    plan: plan.plan.map((s) => ({
      ...s,
      id: crypto.randomUUID(),
      due: nextDueAt(s.weekOffset, now),
      done: false
    }))
  };
}
