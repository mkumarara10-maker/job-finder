import type { ApplicationStatus, OpportunityType, WorkMode } from '../types/database';

export const OPPORTUNITY_TYPE_LABELS: Record<OpportunityType, string> = {
  internship: 'Internship',
  full_time: 'Full-Time',
  freelance: 'Freelance',
  hackathon: 'Hackathon',
};

export const WORK_MODE_LABELS: Record<WorkMode, string> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  on_site: 'On-site',
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  reviewing: 'Reviewing',
  shortlisted: 'Shortlisted',
  interview: 'Interview',
  accepted: 'Accepted',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export const APPLICATION_STATUS_STYLES: Record<ApplicationStatus, string> = {
  applied: 'text-zinc-700',
  reviewing: 'text-amber-700',
  shortlisted: 'text-blue-700',
  interview: 'text-blue-700 font-semibold',
  accepted: 'text-emerald-700 font-semibold',
  rejected: 'text-red-700',
  withdrawn: 'text-zinc-500',
};

/**
 * Validates external URLs so only http/https schemes can be rendered in href/src.
 */
export function getSafeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return 'Rolling';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Rolling';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDeadlineRelative(iso: string | null | undefined): {
  label: string;
  isUrgent: boolean;
  isExpired: boolean;
} {
  if (!iso) return { label: 'Rolling basis', isUrgent: false, isExpired: false };
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return { label: 'Rolling basis', isUrgent: false, isExpired: false };

  const diffDays = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Closed', isUrgent: false, isExpired: true };
  if (diffDays === 0) return { label: 'Closes today', isUrgent: true, isExpired: false };
  if (diffDays === 1) return { label: 'Closes tomorrow', isUrgent: true, isExpired: false };
  if (diffDays <= 7) return { label: `Closes in ${diffDays}d`, isUrgent: true, isExpired: false };
  return { label: `Closes ${formatShortDate(iso)}`, isUrgent: false, isExpired: false };
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getCompanyInitials(company: string): string {
  const words = company
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'VJ';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function sanitizeStorageFilename(filename: string): string {
  const base = filename
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_');
  return base.slice(0, 100) || 'resume.pdf';
}

/**
 * Deterministic overlap between user profile skills and required opportunity skills.
 */
export function computeSkillOverlap(
  userSkills: string[],
  requiredSkills: string[]
): { matched: string[]; missing: string[]; ratio: number } {
  if (requiredSkills.length === 0) return { matched: [], missing: [], ratio: 0 };
  const normalizedUser = new Set(userSkills.map((s) => s.trim().toLowerCase()).filter(Boolean));
  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of requiredSkills) {
    if (normalizedUser.has(skill.trim().toLowerCase())) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }
  return {
    matched,
    missing,
    ratio: matched.length / requiredSkills.length,
  };
}

export function parseCommaOrLineList(raw: string): string[] {
  return raw
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseLineList(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}
