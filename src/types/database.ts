export type OpportunityType = 'internship' | 'full_time' | 'freelance' | 'hackathon';

export type WorkMode = 'remote' | 'hybrid' | 'on_site';

export type ApplicationStatus =
  | 'applied'
  | 'reviewing'
  | 'shortlisted'
  | 'interview'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';

export type UserRole = 'student' | 'organizer' | 'admin';

export type AIInsightType =
  | 'resume_review'
  | 'job_recommendation'
  | 'skill_gap'
  | 'cover_letter_draft';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  university: string | null;
  branch: string | null;
  graduation_year: number | null;
  headline: string | null;
  bio: string | null;
  skills: string[];
  target_roles: string[];
  preferred_locations: string[];
  preferred_types: OpportunityType[];
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  resume_path: string | null;
  resume_filename: string | null;
  resume_size_bytes: number | null;
  resume_uploaded_at: string | null;
  role: UserRole;
  // Future AI readiness fields
  resume_extracted_text: string | null;
  ai_resume_summary: string | null;
  ai_resume_feedback: Record<string, unknown>;
  ai_last_reviewed_at: string | null;
  ai_profile_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Opportunity {
  id: string;
  created_by: string | null;
  title: string;
  company: string;
  company_website: string | null;
  type: OpportunityType;
  work_mode: WorkMode;
  location: string;
  compensation_label: string;
  compensation_min: number | null;
  compensation_max: number | null;
  currency: string;
  duration_label: string | null;
  deadline: string | null;
  description: string;
  responsibilities: string[];
  requirements: string[];
  perks: string[];
  eligibility: string | null;
  skills_required: string[];
  apply_url: string | null;
  contact_email: string | null;
  image_url: string | null;
  is_featured: boolean;
  is_active: boolean;
  views_count: number;
  // Future AI readiness fields
  ai_keywords: string[];
  ai_experience_level: string | null;
  ai_metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SavedOpportunity {
  id: string;
  user_id: string;
  opportunity_id: string;
  notes: string | null;
  created_at: string;
  opportunity?: Opportunity;
}

export interface Application {
  id: string;
  user_id: string;
  opportunity_id: string;
  status: ApplicationStatus;
  cover_letter: string | null;
  resume_path: string | null;
  resume_filename: string | null;
  portfolio_url: string | null;
  github_url: string | null;
  personal_notes: string | null;
  // Future AI readiness fields
  ai_match_score: number | null;
  ai_match_reasons: unknown[];
  ai_resume_tailor_notes: string | null;
  applied_at: string;
  updated_at: string;
  opportunity?: Opportunity;
}

export interface AIInsight {
  id: string;
  user_id: string;
  opportunity_id: string | null;
  insight_type: AIInsightType;
  score: number | null;
  summary: string | null;
  payload: Record<string, unknown>;
  model_version: string | null;
  created_at: string;
}

export interface NewOpportunityInput {
  title: string;
  company: string;
  company_website?: string;
  type: OpportunityType;
  work_mode: WorkMode;
  location: string;
  compensation_label: string;
  duration_label?: string;
  deadline?: string;
  description: string;
  responsibilities: string[];
  requirements: string[];
  perks: string[];
  eligibility?: string;
  skills_required: string[];
  apply_url?: string;
  contact_email?: string;
}

export type AppView = 'discover' | 'saved' | 'applications' | 'profile';
