import type { AIInsight, Opportunity, Profile } from '../types/database';

/**
 * Typed integration contract for future server-side AI features
 * (resume review, semantic recommendation, and skill-gap insights).
 * All results persist cleanly into `public.ai_insights`, `profiles.ai_resume_feedback`,
 * and `applications.ai_match_score`.
 */
export interface ResumeReviewPayload {
  summary: string;
  strengths: string[];
  improvements: string[];
  suggestedSkills: string[];
}

export interface OpportunityRecommendation {
  opportunityId: string;
  score: number;
  reasons: string[];
}

export interface AIServiceContract {
  reviewResume(profile: Profile): Promise<AIInsight | null>;
  recommendOpportunities(
    profile: Profile,
    opportunities: Opportunity[]
  ): Promise<OpportunityRecommendation[]>;
}

/**
 * Computes real profile completeness checks from fields stored in Supabase.
 * Used to prepare student profiles for future AI resume review and matching.
 */
export function getProfileReadinessChecklist(profile: Profile | null): {
  id: string;
  label: string;
  done: boolean;
}[] {
  return [
    {
      id: 'name-university',
      label: 'Full name and campus details',
      done: Boolean(profile?.full_name?.trim() && profile?.university?.trim()),
    },
    {
      id: 'headline-bio',
      label: 'Career headline and short bio',
      done: Boolean(profile?.headline?.trim() && profile?.bio?.trim()),
    },
    {
      id: 'skills',
      label: 'At least 3 core skills added',
      done: (profile?.skills?.length ?? 0) >= 3,
    },
    {
      id: 'resume',
      label: 'Resume uploaded to secure storage',
      done: Boolean(profile?.resume_path),
    },
    {
      id: 'links',
      label: 'GitHub, LinkedIn, or portfolio URL',
      done: Boolean(
        profile?.github_url?.trim() ||
          profile?.linkedin_url?.trim() ||
          profile?.portfolio_url?.trim()
      ),
    },
  ];
}
