import { useEffect, useState } from 'react';
import { Check, FileText, Trash2, Upload } from 'lucide-react';
import {
  OPPORTUNITY_TYPE_LABELS,
  formatFileSize,
  formatShortDate,
  getSafeHttpUrl,
} from '../lib/format';
import {
  createResumeSignedUrl,
  deleteResumeObject,
  uploadResume,
  validateResumeFile,
} from '../services/api';
import { getProfileReadinessChecklist } from '../services/aiReadiness';
import { SetupNotice } from './SetupNotice';
import type { OpportunityType, Profile } from '../types/database';

interface ProfileViewProps {
  userId: string | null;
  userEmail: string | null;
  profile: Profile | null;
  loading: boolean;
  schemaMissing: boolean;
  onRetry: () => void;
  onRequireAuth: () => void;
  onSaveProfile: (updates: Partial<Profile>) => Promise<Profile>;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const ALL_TYPES: OpportunityType[] = ['internship', 'full_time', 'freelance', 'hackathon'];

export function ProfileView({
  userId,
  userEmail,
  profile,
  loading,
  schemaMissing,
  onRetry,
  onRequireAuth,
  onSaveProfile,
  onNotify,
}: ProfileViewProps) {
  const [fullName, setFullName] = useState('');
  const [university, setUniversity] = useState('');
  const [branch, setBranch] = useState('');
  const [graduationYear, setGraduationYear] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [targetRolesInput, setTargetRolesInput] = useState('');
  const [preferredTypes, setPreferredTypes] = useState<OpportunityType[]>(ALL_TYPES);
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? '');
    setUniversity(profile.university ?? '');
    setBranch(profile.branch ?? '');
    setGraduationYear(profile.graduation_year ? String(profile.graduation_year) : '');
    setHeadline(profile.headline ?? '');
    setBio(profile.bio ?? '');
    setSkills(profile.skills ?? []);
    setTargetRolesInput((profile.target_roles ?? []).join(', '));
    setPreferredTypes(
      profile.preferred_types && profile.preferred_types.length > 0
        ? profile.preferred_types
        : ALL_TYPES
    );
    setGithubUrl(profile.github_url ?? '');
    setLinkedinUrl(profile.linkedin_url ?? '');
    setPortfolioUrl(profile.portfolio_url ?? '');
  }, [profile]);

  const checklist = getProfileReadinessChecklist(profile);
  const completedCount = checklist.filter((c) => c.done).length;

  const addSkill = () => {
    const cleaned = skillInput.trim();
    if (!cleaned) return;
    if (!skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      setSkills((prev) => [...prev, cleaned]);
    }
    setSkillInput('');
  };

  const removeSkill = (target: string) => {
    setSkills((prev) => prev.filter((s) => s !== target));
  };

  const togglePreferredType = (type: OpportunityType) => {
    setPreferredTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedYear = graduationYear.trim() ? Number(graduationYear.trim()) : null;
    if (
      parsedYear !== null &&
      (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2040)
    ) {
      setError('Graduation year must be between 2000 and 2040.');
      return;
    }

    for (const [label, value] of [
      ['GitHub', githubUrl],
      ['LinkedIn', linkedinUrl],
      ['Portfolio', portfolioUrl],
    ] as const) {
      if (value.trim() && !getSafeHttpUrl(value)) {
        setError(`${label} URL must start with https:// or http://`);
        return;
      }
    }

    setSaving(true);
    try {
      const targetRoles = targetRolesInput
        .split(',')
        .map((r) => r.trim())
        .filter(Boolean);

      await onSaveProfile({
        full_name: fullName.trim() || 'Student',
        university: university.trim() || null,
        branch: branch.trim() || null,
        graduation_year: parsedYear,
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        skills,
        target_roles: targetRoles,
        preferred_types: preferredTypes.length > 0 ? preferredTypes : ALL_TYPES,
        github_url: githubUrl.trim() || null,
        linkedin_url: linkedinUrl.trim() || null,
        portfolio_url: portfolioUrl.trim() || null,
      });
      onNotify('Profile saved.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !userId) return;

    const validationError = validateResumeFile(file);
    if (validationError) {
      onNotify(validationError, 'error');
      return;
    }

    setUploadingResume(true);
    try {
      const previousPath = profile?.resume_path;
      const uploaded = await uploadResume(userId, file);
      await onSaveProfile({
        resume_path: uploaded.path,
        resume_filename: uploaded.filename,
        resume_size_bytes: uploaded.sizeBytes,
        resume_uploaded_at: uploaded.uploadedAt,
      });
      if (previousPath) {
        await deleteResumeObject(previousPath).catch(() => undefined);
      }
      onNotify('Resume uploaded securely.', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Resume upload failed.', 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  const handleDownloadResume = async () => {
    if (!profile?.resume_path) return;
    try {
      const signedUrl = await createResumeSignedUrl(profile.resume_path);
      const link = document.createElement('a');
      link.href = signedUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to open resume.', 'error');
    }
  };

  const handleDeleteResume = async () => {
    if (!profile?.resume_path) return;
    setUploadingResume(true);
    try {
      const targetPath = profile.resume_path;
      await onSaveProfile({
        resume_path: null,
        resume_filename: null,
        resume_size_bytes: null,
        resume_uploaded_at: null,
      });
      await deleteResumeObject(targetPath).catch(() => undefined);
      onNotify('Resume removed from your vault.', 'neutral');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not delete resume.', 'error');
    } finally {
      setUploadingResume(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
          Profile &amp; resume
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Maintain your academic details, core skills, and private resume for one-click applications and skill matching.
        </p>
      </div>

      {schemaMissing ? (
        <div className="mt-6">
          <SetupNotice onRetry={onRetry} />
        </div>
      ) : !userId ? (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-zinc-900">
            Sign in to manage your student profile
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600">
            Upload your resume to private Supabase Storage and unlock automatic skill overlap highlights across listings.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
          >
            Sign in
          </button>
        </div>
      ) : loading ? (
        <div className="mt-6 space-y-4">
          <div className="h-32 w-full rounded-xl bg-zinc-100 animate-pulse" />
          <div className="h-64 w-full rounded-xl bg-zinc-100 animate-pulse" />
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Main Profile Form */}
          <form onSubmit={handleSave} className="space-y-7 lg:col-span-8">
            <div className="space-y-5">
              <h2 className="font-display text-lg font-semibold text-zinc-900">Basic information</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-name" className="block text-sm font-medium text-zinc-800">
                    Full name
                  </label>
                  <input
                    id="prof-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-800">Email</label>
                  <input
                    type="email"
                    value={userEmail ?? ''}
                    disabled
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label htmlFor="prof-uni" className="block text-sm font-medium text-zinc-800">
                    University
                  </label>
                  <input
                    id="prof-uni"
                    type="text"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    placeholder="VIT Vellore"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label htmlFor="prof-branch" className="block text-sm font-medium text-zinc-800">
                    Degree / Branch
                  </label>
                  <input
                    id="prof-branch"
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="B.Tech CSE"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label htmlFor="prof-grad" className="block text-sm font-medium text-zinc-800">
                    Graduation year
                  </label>
                  <input
                    id="prof-grad"
                    type="number"
                    min={2000}
                    max={2040}
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    placeholder="2027"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 font-mono text-sm text-zinc-900 tabular-nums focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prof-headline" className="block text-sm font-medium text-zinc-800">
                  Headline
                </label>
                <input
                  id="prof-headline"
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Full-stack student developer focused on TypeScript & PostgreSQL"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prof-bio" className="block text-sm font-medium text-zinc-800">
                  Short bio
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Summarize your technical focus, notable projects, or hackathon builds..."
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                />
              </div>
            </div>

            {/* Skills & Preferences */}
            <div className="space-y-5 border-t border-zinc-200 pt-7">
              <h2 className="font-display text-lg font-semibold text-zinc-900">
                Skills &amp; preferences
              </h2>

              <div>
                <label htmlFor="prof-skill-input" className="block text-sm font-medium text-zinc-800">
                  Core skills
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="prof-skill-input"
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    placeholder="Add a skill (e.g. React, PostgreSQL, Python)"
                    className="flex-1 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addSkill}
                    className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
                  >
                    Add
                  </button>
                </div>

                {skills.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => removeSkill(skill)}
                        title={`Remove ${skill}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                      >
                        <span>{skill}</span>
                        <span aria-hidden="true" className="text-zinc-400">×</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="prof-target-roles" className="block text-sm font-medium text-zinc-800">
                  Target roles (comma-separated)
                </label>
                <input
                  id="prof-target-roles"
                  type="text"
                  value={targetRolesInput}
                  onChange={(e) => setTargetRolesInput(e.target.value)}
                  placeholder="Frontend Intern, Product Designer, ML Research Intern"
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-zinc-800">
                  Preferred opportunity types
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ALL_TYPES.map((type) => {
                    const selected = preferredTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => togglePreferredType(type)}
                        className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                          selected
                            ? 'border-blue-700 bg-blue-700 text-white'
                            : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        {OPPORTUNITY_TYPE_LABELS[type]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Links */}
            <div className="space-y-4 border-t border-zinc-200 pt-7">
              <h2 className="font-display text-lg font-semibold text-zinc-900">Links</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="prof-github" className="block text-sm font-medium text-zinc-800">
                    GitHub
                  </label>
                  <input
                    id="prof-github"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prof-linkedin" className="block text-sm font-medium text-zinc-800">
                    LinkedIn
                  </label>
                  <input
                    id="prof-linkedin"
                    type="url"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/..."
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="prof-portfolio" className="block text-sm font-medium text-zinc-800">
                    Portfolio
                  </label>
                  <input
                    id="prof-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourname.dev"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </p>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-700 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? 'Saving changes...' : 'Save profile'}
              </button>
            </div>
          </form>

          {/* Side Column: Resume Vault & Readiness */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5">
              <h2 className="font-display text-base font-semibold text-zinc-900">Resume vault</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                Stored privately in Supabase Storage under your account folder. PDF, DOC, or DOCX up to 5 MB.
              </p>

              {profile?.resume_path ? (
                <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
                  <div className="flex items-start gap-2.5">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-zinc-900">
                        {profile.resume_filename || 'resume.pdf'}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500 tabular-nums">
                        {formatFileSize(profile.resume_size_bytes)} · {formatShortDate(profile.resume_uploaded_at)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleDownloadResume()}
                      className="text-xs font-medium text-blue-700 hover:text-blue-800"
                    >
                      Preview file
                    </button>
                    <button
                      type="button"
                      disabled={uploadingResume}
                      onClick={() => void handleDeleteResume()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : null}

              <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-white px-4 py-3 text-sm font-medium text-zinc-800 transition-colors hover:border-blue-700 hover:text-blue-700">
                <Upload className="h-4 w-4" />
                <span>
                  {uploadingResume
                    ? 'Uploading...'
                    : profile?.resume_path
                      ? 'Replace resume'
                      : 'Upload resume'}
                </span>
                <input
                  type="file"
                  disabled={uploadingResume}
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => void handleResumeUpload(e)}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-zinc-900">
                  Profile readiness
                </h2>
                <span className="font-mono text-xs text-zinc-600 tabular-nums">
                  {completedCount}/{checklist.length}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Complete fields to unlock better skill matching and prepare for future resume review tools.
              </p>

              <ul className="mt-4 space-y-2.5">
                {checklist.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5 text-xs">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        item.done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-zinc-300 bg-white'
                      }`}
                    >
                      {item.done && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    <span className={item.done ? 'text-zinc-900' : 'text-zinc-500'}>
                      {item.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
