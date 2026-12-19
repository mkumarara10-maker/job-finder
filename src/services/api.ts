import { supabase } from '../lib/supabase';
import { sanitizeStorageFilename } from '../lib/format';
import type {
  Application,
  ApplicationStatus,
  NewOpportunityInput,
  Opportunity,
  Profile,
  SavedOpportunity,
} from '../types/database';

const RESUME_BUCKET = 'resumes';
const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_EXTENSIONS = new Set(['pdf', 'doc', 'docx']);
const ALLOWED_RESUME_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

// ============================================================================
// Opportunities
// ============================================================================

export async function fetchOpportunities(): Promise<Opportunity[]> {
  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Opportunity[];
}

export async function createOpportunity(
  userId: string,
  input: NewOpportunityInput
): Promise<Opportunity> {
  const payload = {
    created_by: userId,
    title: input.title.trim(),
    company: input.company.trim(),
    company_website: input.company_website?.trim() || null,
    type: input.type,
    work_mode: input.work_mode,
    location: input.location.trim(),
    compensation_label: input.compensation_label.trim(),
    duration_label: input.duration_label?.trim() || null,
    deadline: input.deadline ? new Date(input.deadline).toISOString() : null,
    description: input.description.trim(),
    responsibilities: input.responsibilities,
    requirements: input.requirements,
    perks: input.perks,
    eligibility: input.eligibility?.trim() || null,
    skills_required: input.skills_required,
    apply_url: input.apply_url?.trim() || null,
    contact_email: input.contact_email?.trim() || null,
    is_active: true,
    is_featured: false,
  };

  const { data, error } = await supabase
    .from('opportunities')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw error;
  return data as Opportunity;
}

// ============================================================================
// Profiles
// ============================================================================

export async function fetchOrCreateProfile(
  userId: string,
  email: string,
  fullNameFallback?: string
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw error;
  if (data) return data as Profile;

  // Brief pause in case the on_auth_user_created trigger is still committing
  const fallbackName = fullNameFallback?.trim() || email.split('@')[0] || 'Student';
  const normalizedEmail = email.trim().toLowerCase();

  const { data: inserted, error: insertError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        email: normalizedEmail,
        full_name: fallbackName,
      },
      { onConflict: 'id' }
    )
    .select('*')
    .maybeSingle();

  if (!insertError && inserted) {
    return inserted as Profile;
  }

  // Fallback select if trigger inserted the row concurrently
  const { data: retryData, error: retryError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (retryError) throw insertError ?? retryError;
  return retryData as Profile;
}

export async function updateProfile(
  userId: string,
  updates: Partial<
    Pick<
      Profile,
      | 'full_name'
      | 'university'
      | 'branch'
      | 'graduation_year'
      | 'headline'
      | 'bio'
      | 'skills'
      | 'target_roles'
      | 'preferred_locations'
      | 'preferred_types'
      | 'github_url'
      | 'linkedin_url'
      | 'portfolio_url'
      | 'resume_path'
      | 'resume_filename'
      | 'resume_size_bytes'
      | 'resume_uploaded_at'
    >
  >
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data as Profile;
}

// ============================================================================
// Saved Opportunities
// ============================================================================

export async function fetchSavedOpportunities(userId: string): Promise<SavedOpportunity[]> {
  const { data, error } = await supabase
    .from('saved_opportunities')
    .select('*, opportunity:opportunities(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as SavedOpportunity[];
}

export async function saveOpportunity(
  userId: string,
  opportunityId: string
): Promise<SavedOpportunity> {
  const { data, error } = await supabase
    .from('saved_opportunities')
    .insert({ user_id: userId, opportunity_id: opportunityId })
    .select('*, opportunity:opportunities(*)')
    .single();

  if (error) throw error;
  return data as SavedOpportunity;
}

export async function removeSavedOpportunity(
  userId: string,
  opportunityId: string
): Promise<void> {
  const { error } = await supabase
    .from('saved_opportunities')
    .delete()
    .eq('user_id', userId)
    .eq('opportunity_id', opportunityId);

  if (error) throw error;
}

export async function updateSavedNotes(
  userId: string,
  opportunityId: string,
  notes: string
): Promise<void> {
  const { error } = await supabase
    .from('saved_opportunities')
    .update({ notes: notes.trim() || null })
    .eq('user_id', userId)
    .eq('opportunity_id', opportunityId);

  if (error) throw error;
}

// ============================================================================
// Applications
// ============================================================================

export async function fetchApplications(userId: string): Promise<Application[]> {
  const { data, error } = await supabase
    .from('applications')
    .select('*, opportunity:opportunities(*)')
    .eq('user_id', userId)
    .order('applied_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as Application[];
}

export async function submitApplication(params: {
  userId: string;
  opportunityId: string;
  coverLetter?: string;
  resumePath?: string | null;
  resumeFilename?: string | null;
  portfolioUrl?: string;
  githubUrl?: string;
}): Promise<Application> {
  const { data, error } = await supabase
    .from('applications')
    .insert({
      user_id: params.userId,
      opportunity_id: params.opportunityId,
      status: 'applied',
      cover_letter: params.coverLetter?.trim() || null,
      resume_path: params.resumePath ?? null,
      resume_filename: params.resumeFilename ?? null,
      portfolio_url: params.portfolioUrl?.trim() || null,
      github_url: params.githubUrl?.trim() || null,
    })
    .select('*, opportunity:opportunities(*)')
    .single();

  if (error) throw error;
  return data as Application;
}

export async function updateApplication(
  userId: string,
  applicationId: string,
  updates: { status?: ApplicationStatus; personal_notes?: string }
): Promise<Application> {
  const payload: Record<string, unknown> = {};
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.personal_notes !== undefined) {
    payload.personal_notes = updates.personal_notes.trim() || null;
  }

  const { data, error } = await supabase
    .from('applications')
    .update(payload)
    .eq('id', applicationId)
    .eq('user_id', userId)
    .select('*, opportunity:opportunities(*)')
    .single();

  if (error) throw error;
  return data as Application;
}

export async function deleteApplication(
  userId: string,
  applicationId: string
): Promise<void> {
  const { error } = await supabase
    .from('applications')
    .delete()
    .eq('id', applicationId)
    .eq('user_id', userId);

  if (error) throw error;
}

// ============================================================================
// Supabase Storage — Private Resumes Bucket
// ============================================================================

export function validateResumeFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!ALLOWED_RESUME_EXTENSIONS.has(ext) && !ALLOWED_RESUME_MIMES.has(file.type)) {
    return 'Please upload a PDF, DOC, or DOCX resume file.';
  }
  if (file.size > MAX_RESUME_BYTES) {
    return 'Resume file must be 5 MB or smaller.';
  }
  return null;
}

export async function uploadResume(
  userId: string,
  file: File
): Promise<{ path: string; filename: string; sizeBytes: number; uploadedAt: string }> {
  const validationError = validateResumeFile(file);
  if (validationError) throw new Error(validationError);

  const safeName = sanitizeStorageFilename(file.name);
  const path = `${userId}/${Date.now()}-${safeName}`;

  const { error } = await supabase.storage.from(RESUME_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'application/pdf',
  });

  if (error) throw error;

  return {
    path,
    filename: file.name,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export async function createResumeSignedUrl(path: string, expiresInSeconds = 3600): Promise<string> {
  const { data, error } = await supabase.storage
    .from(RESUME_BUCKET)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Unable to generate a temporary link for this resume.');
  }
  return data.signedUrl;
}

export async function deleteResumeObject(path: string): Promise<void> {
  const { error } = await supabase.storage.from(RESUME_BUCKET).remove([path]);
  if (error) throw error;
}
