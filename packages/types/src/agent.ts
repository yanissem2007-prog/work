/**
 * Career agent brief — the contract returned by GET /api/v1/agent/brief.
 * Mirrors apps/api/src/modules/agent/agent.types.ts.
 */

export type AgentPersona = 'student' | 'talent' | 'recruiter';

export type AgentDimension = 'profile' | 'proof' | 'market' | 'momentum' | 'interview';

export type AgentTier = 'foundation' | 'building' | 'ready' | 'standout';

export type AgentMissionId =
  | 'verifyEmail'
  | 'completeProfile'
  | 'addSkills'
  | 'createCv'
  | 'refreshCv'
  | 'learnGap'
  | 'applyTopMatch'
  | 'followUp'
  | 'prepInterview'
  | 'practiceInterview'
  | 'startRoadmap'
  | 'linkCompany'
  | 'postJob'
  | 'reviewApplicants'
  | 'publishDrafts';

export interface AgentMission {
  id: AgentMissionId;
  dimension: AgentDimension | 'hiring';
  impact: number;
  priority: number;
  urgent: boolean;
  href: string;
  params: Record<string, string | number>;
  variant?: string;
}

export interface AgentReadiness {
  score: number;
  tier: AgentTier;
  dimensions: Record<AgentDimension, number>;
}

export interface AgentMarket {
  topMatch: number | null;
  strongMatches: number;
  gap: { skill: string; share: number } | null;
}

export interface AgentPipeline {
  active: number;
  interview: number;
  offer: number;
  stale: number;
}

export interface AgentHiring {
  companyLinked: boolean;
  openJobs: number;
  draftJobs: number;
  awaitingReview: number;
  newApplicants: number;
  interviewing: number;
}

export interface AgentBrief {
  persona: AgentPersona;
  readiness: AgentReadiness | null;
  missions: AgentMission[];
  market: AgentMarket | null;
  pipeline: AgentPipeline | null;
  hiring: AgentHiring | null;
  generatedAt: string;
}
