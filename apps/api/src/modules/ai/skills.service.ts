import { z } from 'zod';
import { fold } from '@work/types/wilayas';
import { UserModel } from '../auth/auth.model';
import { JobModel } from '../jobs/jobs.model';
import { visibleJobs } from '../jobs/jobs.query';
import { canonicalSkill } from '../jobs/skills';
import { aiAccess } from './access';
import { data, generate, type Language } from './services/generate';
import { candidateSheet, lines } from './studio.service';

const JOBS_READ = 60;
const TOP_SKILLS = 12;

/** Skills the open jobs for a role ask for, most frequent first. Counted here, never by the model. */
export async function demandFor(role: string) {
  const words = fold(role)
    .split(/[^\p{L}\p{N}+#.]+/u)
    .filter((w) => w.length > 2)
    .slice(0, 6)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return { jobs: 0, skills: [] };
  const jobs = await JobModel.find({ ...visibleJobs(), $and: words.map((w) => ({ searchText: new RegExp(w) })) })
    .select('skills')
    .limit(JOBS_READ)
    .lean();
  const counts = new Map<string, { name: string; jobs: number }>();
  for (const job of jobs) {
    // One vote per job, whatever the spelling.
    const unique = new Map((job.skills ?? []).map((skill) => [canonicalSkill(skill), skill]));
    for (const [key, name] of unique) counts.set(key, { name, jobs: (counts.get(key)?.jobs ?? 0) + 1 });
  }
  const skills = [...counts.values()].sort((a, b) => b.jobs - a.jobs).slice(0, TOP_SKILLS);
  return { jobs: jobs.length, skills };
}

/** The member's skills, if the AI tools may read them. */
async function knownSkills(userId: string): Promise<Set<string> | null> {
  if (!(await aiAccess(userId)).readProfile) return null;
  const user = await UserModel.findById(userId).select('skills').lean();
  return new Set((user?.skills ?? []).map(canonicalSkill));
}

const Gap = z.object({
  summary: z.string(),
  strengths: lines(6),
  gaps: z
    .array(
      z.object({
        skill: z.string().min(1).max(80),
        priority: z.enum(['high', 'medium', 'low']),
        why: z.string(),
        firstStep: z.string()
      })
    )
    .max(16)
    .transform((g) => g.slice(0, 8))
});

export async function skillGap(input: { userId: string; role: string; language: Language }) {
  const [demand, sheet] = await Promise.all([demandFor(input.role), candidateSheet(input.userId)]);
  const result = await generate(Gap, {
    language: input.language,
    temperature: 0.3,
    system: 'You compare a person with the job they want. You are concrete, honest and encouraging.',
    prompt: `Which skills does this person still need for the role?
Role: ${data(input.role)}
Candidate: ${data(sheet)}
Skills asked for by the ${demand.jobs} open jobs found on the site: ${data(JSON.stringify(demand.skills))}

Judge only what the sheet shows. A skill that is absent may simply not be written down: say so in the summary. Give each gap a first step that takes less than a week and costs nothing.
JSON shape: {"summary": string (2 or 3 sentences), "strengths": string[] (up to 6, useful for this role), "gaps": [{"skill": string, "priority": "high" | "medium" | "low", "why": string, "firstStep": string}] (up to 8, the most important first)}`
  });
  return { ...result, demand };
}

const JobReading = z.object({
  title: z.string(),
  summary: z.string(),
  mustHave: lines(12),
  niceToHave: lines(10),
  duties: lines(8),
  warnings: lines(5),
  questions: lines(5)
});

export async function analyzeJob(input: { userId: string; text: string; language: Language }) {
  const [result, known] = await Promise.all([
    generate(JobReading, {
      language: input.language,
      temperature: 0.2,
      system: 'You read job descriptions for candidates. You separate what is required from what is wished for.',
      prompt: `Explain this job description.
Text: ${data(input.text)}

JSON shape: {"title": string, "summary": string (2 sentences in plain words), "mustHave": string[] (required skills, one short name each), "niceToHave": string[] (the same for optional skills), "duties": string[], "warnings": string[] (only what the text itself shows: missing salary, vague contract, request for money or documents, too many roles in one; empty if none), "questions": string[] (to ask the recruiter)}`
    }),
    knownSkills(input.userId)
  ]);
  // Compared here rather than by the model, so that the same profile always gives the same answer.
  const skills = result.mustHave.map((name) => ({ name, known: known ? known.has(canonicalSkill(name)) : null }));
  return { ...result, mustHave: skills };
}
