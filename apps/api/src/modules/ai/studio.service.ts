import { z } from 'zod';
import { HttpError } from '../../middleware/error';
import { UserModel } from '../auth/auth.model';
import { CompanyModel } from '../jobs/company.model';
import { visibleJobs } from '../jobs/jobs.query';
import { JobModel } from '../jobs/jobs.model';
import { ProfileModel } from '../users/profile.model';
import { aiAccess } from './access';
import { data, generate, type Language } from './services/generate';

const score = z.coerce
  .number()
  .min(0)
  .max(100)
  .transform((n) => Math.round(n));
export const lines = (max: number) =>
  z
    .array(z.string().min(1))
    .max(max * 2)
    .transform((l) => l.slice(0, max));

/* ─── CV analysis ─── */

export const CV_CRITERIA = ['structure', 'experience', 'skills', 'language', 'readability', 'ats'] as const;
const Criterion = z.object({ score, comment: z.string() });

const Analysis = z.object({
  summary: z.string(),
  criteria: z.object({
    structure: Criterion,
    experience: Criterion,
    skills: Criterion,
    language: Criterion,
    readability: Criterion,
    ats: Criterion
  }),
  strengths: lines(5),
  missing: lines(6),
  actions: z
    .array(z.object({ issue: z.string(), fix: z.string() }))
    .max(16)
    .transform((a) => a.slice(0, 8))
});

export async function analyzeCv(input: { text: string; targetRole?: string; language: Language }) {
  const result = await generate(Analysis, {
    language: input.language,
    temperature: 0.2,
    system:
      'You review CVs for the Algerian and international job market. You are precise, fair and useful. You judge only what is written.',
    prompt: `Review this CV${input.targetRole ? ` for the role below` : ''}.
${input.targetRole ? `Role: ${data(input.targetRole)}` : ''}
CV: ${data(input.text)}

Score each criterion from 0 to 100:
- structure: sections, order, dates
- experience: concrete results rather than duties
- skills: relevant and backed by the experience
- language: spelling and clarity
- readability: length and density
- ats: plain headings and standard wording that software can parse. The layout itself is not visible to you: say so.

JSON shape: {"summary": string, "criteria": {"structure": {"score": number, "comment": string}, "experience": {...}, "skills": {...}, "language": {...}, "readability": {...}, "ats": {...}}, "strengths": string[], "missing": string[], "actions": [{"issue": string, "fix": string}]}
Give 3 to 8 actions, the most useful first.`
  });
  const scores = CV_CRITERIA.map((key) => result.criteria[key].score);
  // A plain average, so the total can always be explained by the six lines under it.
  return { ...result, score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) };
}

/* ─── Cover letter ─── */

export const TONES = ['formal', 'warm', 'direct'] as const;

/** What the AI is told about a member, or nothing if they keep their profile to themselves. */
export async function candidateSheet(userId: string) {
  if (!(await aiAccess(userId)).readProfile) return 'The candidate does not share their profile.';
  const [user, profile] = await Promise.all([
    UserModel.findById(userId).select('name headline bio location skills universityName').lean(),
    ProfileModel.findOne({ userId }).select('experience education').lean()
  ]);
  return JSON.stringify({
    name: user?.name,
    headline: user?.headline,
    bio: user?.bio,
    location: user?.location,
    university: user?.universityName,
    skills: user?.skills,
    experience: profile?.experience?.map((e) => ({ role: e.role, company: e.company, description: e.description })),
    education: profile?.education?.map((e) => ({ school: e.school, degree: e.degree, field: e.field }))
  });
}

export async function writeCoverLetter(input: {
  userId: string;
  jobId: string;
  language: Language;
  tone: (typeof TONES)[number];
  notes?: string;
}) {
  const job = await JobModel.findOne({ _id: input.jobId, ...visibleJobs() }).lean();
  if (!job) throw new HttpError(404, 'NOT_FOUND', 'Job');
  const company = await CompanyModel.findById(job.companyId).select('name industry').lean();
  return generate(z.object({ letter: z.string().min(80).max(4000), tips: lines(3) }), {
    language: input.language,
    temperature: 0.6,
    system: 'You write honest, specific cover letters. No clichés, no flattery, 180 to 280 words.',
    prompt: `Write a cover letter. Tone: ${input.tone}.
Use only facts from the candidate sheet and notes. Link two or three of them to what the job asks for. If the sheet is thin, stay short rather than padding.
Candidate: ${data(await candidateSheet(input.userId))}
Notes from the candidate: ${data(input.notes ?? 'none')}
Job: ${data(JSON.stringify({ title: job.title, company: company?.name, industry: company?.industry, skills: job.skills, description: job.description.slice(0, 4000) }))}

JSON shape: {"letter": string (paragraphs separated by blank lines), "tips": string[] (up to 3 things to complete or check before sending)}`
  });
}

/* ─── Interview practice ─── */

export const INTERVIEW_KINDS = ['mixed', 'behavioral', 'technical'] as const;
export const INTERVIEW_LEVELS = ['intern', 'entry', 'mid', 'senior'] as const;

export async function interviewQuestions(input: {
  role: string;
  kind: (typeof INTERVIEW_KINDS)[number];
  level: (typeof INTERVIEW_LEVELS)[number];
  count: number;
  language: Language;
}) {
  const Questions = z.object({
    questions: z
      .array(z.object({ kind: z.enum(['behavioral', 'technical']), question: z.string().min(5) }))
      .min(input.count)
      .transform((q) => q.slice(0, input.count))
  });
  return generate(Questions, {
    language: input.language,
    temperature: 0.8,
    system: 'You are an experienced interviewer. You ask realistic questions, one idea at a time.',
    prompt: `Prepare exactly ${input.count} interview questions, easiest first.
Role: ${data(input.role)}
Level: ${input.level}. Type: ${input.kind === 'mixed' ? 'both behavioral and technical' : input.kind}.
JSON shape: {"questions": [{"kind": "behavioral" | "technical", "question": string}]}`
  });
}

const Feedback = z.object({
  score,
  content: z.string(),
  communication: z.string(),
  improvements: lines(4),
  example: z.string()
});

export function reviewAnswer(input: { role: string; question: string; answer: string; language: Language }) {
  return generate(Feedback, {
    language: input.language,
    temperature: 0.3,
    system: 'You coach people for interviews. You are kind, concrete and honest. A weak answer gets a low score.',
    prompt: `Review this answer.
Role: ${data(input.role)}
Question: ${data(input.question)}
Answer: ${data(input.answer)}
JSON shape: {"score": number 0-100, "content": string (is it right and complete?), "communication": string (structure and clarity), "improvements": string[] (up to 4), "example": string (outline of a strong answer, with placeholders for personal facts)}`
  });
}

/* ─── CV writing help ─── */

export const CV_HELP = ['summary', 'experience-bullet', 'skills-suggest', 'rewrite'] as const;

const HELP_TASK: Record<(typeof CV_HELP)[number], string> = {
  summary: 'Write a two-sentence professional summary.',
  'experience-bullet': 'Write three short bullet points for this experience, one per line, each starting with a verb.',
  'skills-suggest': 'Suggest up to eight relevant skills that are not listed yet, separated by commas.',
  rewrite: 'Rewrite this text to be clearer and stronger, keeping the same facts and about the same length.'
};

export async function cvHelp(kind: (typeof CV_HELP)[number], context: Record<string, unknown>, language: Language) {
  const { suggestion } = await generate(z.object({ suggestion: z.string().min(1).max(3000) }), {
    language,
    system: 'You help people write their CV. Plain words, no exaggeration.',
    prompt: `${HELP_TASK[kind]}
Material: ${data(JSON.stringify(context).slice(0, 6000))}
JSON shape: {"suggestion": string}`
  });
  return suggestion;
}
