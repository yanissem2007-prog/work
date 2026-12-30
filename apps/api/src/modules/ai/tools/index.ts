import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { JobQuery, listJobs } from '../../jobs/jobs.query';
import { CvModel } from '../../cv/cv.model';
import { UserModel } from '../../auth/auth.model';

/**
 * What the model may call: only tools that read WORK's own data. Rewriting,
 * advice and practice questions are the model's job; the templates further down
 * serve the built-in assistant, which answers when no model is available.
 */
export const tools: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'recommendJobs',
      description:
        "Search WORK for live job openings matching the user's skills, type, remote preference, and salary. Use when the user asks for job suggestions or matches.",
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Free-text search (titles, skills, companies)' },
          remote: { type: 'boolean' },
          minSalary: { type: 'number', description: 'Minimum monthly salary in Algerian dinars' },
          skills: { type: 'array', items: { type: 'string' } },
          limit: { type: 'number', default: 5, maximum: 10 }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'getMyProfile',
      description: "Read the current user's profile, skills, and latest CV — useful before personalised advice.",
      parameters: { type: 'object', properties: {} }
    }
  }
];

/* ─── Implementations ─── */

export async function runTool(name: string, args: Record<string, unknown>, ctx: { userId: string }): Promise<unknown> {
  switch (name) {
    case 'recommendJobs':
      return recommendJobs(args, ctx);
    case 'improveCvBullets':
      return improveCvBullets(args);
    case 'suggestSkills':
      return suggestSkills(args);
    case 'interviewQuestion':
      return interviewQuestion(args);
    case 'getMyProfile':
      return getMyProfile(ctx);
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

async function recommendJobs(args: Record<string, unknown>, ctx: { userId: string }) {
  const limit = Math.min(10, Number(args.limit) || 5);
  const user = await UserModel.findById(ctx.userId).select('skills').lean();
  const wanted = Array.isArray(args.skills) && args.skills.length ? args.skills.map(String) : (user?.skills ?? []);
  const base = JobQuery.parse({
    q: args.query ? String(args.query).slice(0, 120) : undefined,
    remote: args.remote === true ? 'true' : undefined,
    salaryMin: Number(args.minSalary) > 0 ? Math.round(Number(args.minSalary)) : undefined,
    limit
  });
  const { items: jobs } = await listJobs(wanted.length ? { ...base, skills: wanted } : base);

  return jobs.map((j) => ({
    id: String(j._id),
    title: j.title,
    company: j.company?.name,
    companySlug: j.company?.slug,
    location: j.location ?? (j.remote ? 'Remote' : null),
    salaryMin: j.salaryMin,
    salaryMax: j.salaryMax,
    currency: j.currency,
    type: j.type,
    experienceLevel: j.experienceLevel,
    skills: j.skills,
    href: `/jobs/${j._id}`
  }));
}

function improveCvBullets(args: Record<string, unknown>) {
  const role = String(args.role ?? 'professional');
  return {
    bullets: [
      `Led the redesign of [system] that shipped on time and increased [metric] by [%].`,
      `Cut [latency/cost/time] by [%] through [specific change], saving [hours] per [period].`,
      `Mentored [n] ${role}s; [n] promoted within 18 months.`
    ],
    tip: 'Replace bracketed values with real numbers. Strong verbs + measurable outcomes always beat duties.'
  };
}

function suggestSkills(args: Record<string, unknown>) {
  const role = String(args.targetRole ?? '').toLowerCase();
  const map: Record<string, string[]> = {
    frontend: ['TypeScript', 'React', 'Next.js', 'CSS', 'Tailwind', 'GSAP', 'Framer Motion', 'Web performance'],
    backend: ['Node.js', 'TypeScript', 'PostgreSQL', 'Redis', 'gRPC', 'Docker', 'Kubernetes', 'Observability'],
    'product manager': ['Discovery', 'Roadmapping', 'A/B testing', 'SQL', 'Figma', 'OKRs', 'Stakeholder mgmt'],
    designer: ['Figma', 'Design Systems', 'Prototyping', 'Motion', 'Research', 'Accessibility'],
    ml: ['Python', 'PyTorch', 'Transformers', 'CUDA', 'Data engineering', 'MLOps']
  };
  const key = Object.keys(map).find((k) => role.includes(k));
  return { skills: map[key ?? 'frontend'] };
}

function interviewQuestion(args: Record<string, unknown>) {
  const role = String(args.role ?? 'engineer');
  const kind = String(args.kind ?? 'behavioral');
  const samples: Record<string, string> = {
    behavioral: `Tell me about a time you had to ship a ${role} project under significant ambiguity. What did you do, what was the outcome, and what would you do differently?`,
    'system-design': `Design a notification system for a social network with 50M users. Walk me through the data model, fan-out strategy, and read path.`,
    technical: `Given an array of intervals, return the minimum number of meeting rooms required.`,
    product: `You launched a feature that hit its primary metric but hurt retention. What do you do next?`
  };
  return {
    question: samples[kind] ?? samples.behavioral,
    rubric: [
      'Clarify scope and constraints first.',
      'Drive to a concrete approach, not just options.',
      'Quantify trade-offs.',
      'Close with what you learned or would do differently.'
    ]
  };
}

async function getMyProfile(ctx: { userId: string }) {
  const user = await UserModel.findById(ctx.userId)
    .select('handle name role headline location skills bio companyName universityName')
    .lean();
  const cv = await CvModel.findOne({ userId: ctx.userId })
    .sort({ lastEditedAt: -1 })
    .select('title template lastEditedAt')
    .lean();
  return { user, latestCv: cv };
}
