import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, FileText, Upload, X } from 'lucide-react';
import {
  OPPORTUNITY_TYPE_LABELS,
  WORK_MODE_LABELS,
  computeSkillOverlap,
  formatDeadlineRelative,
  formatShortDate,
  getCompanyInitials,
  getSafeHttpUrl,
} from '../lib/format';
import { submitApplication, uploadResume, validateResumeFile } from '../services/api';
import type { Application, Opportunity, Profile } from '../types/database';

interface OpportunityDrawerProps {
  opportunity: Opportunity | null;
  profile: Profile | null;
  userId: string | null;
  isSaved: boolean;
  existingApplication: Application | null;
  onClose: () => void;
  onToggleSave: (opportunity: Opportunity) => void;
  onRequireAuth: () => void;
  onApplicationSubmitted: (application: Application) => void;
  onProfileResumeUpdated: (meta: {
    resume_path: string;
    resume_filename: string;
    resume_size_bytes: number;
    resume_uploaded_at: string;
  }) => Promise<void>;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

export function OpportunityDrawer({
  opportunity,
  profile,
  userId,
  isSaved,
  existingApplication,
  onClose,
  onToggleSave,
  onRequireAuth,
  onApplicationSubmitted,
  onProfileResumeUpdated,
  onNotify,
}: OpportunityDrawerProps) {
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [saveAsDefaultResume, setSaveAsDefaultResume] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!opportunity) return;
    setShowApplyForm(false);
    setCoverLetter('');
    setSelectedFile(null);
    setFormError(null);
    setPortfolioUrl(profile?.portfolio_url ?? '');
    setGithubUrl(profile?.github_url ?? '');
  }, [opportunity, profile?.github_url, profile?.portfolio_url]);

  useEffect(() => {
    if (!opportunity) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [opportunity, onClose]);

  if (!opportunity) return null;

  const deadline = formatDeadlineRelative(opportunity.deadline);
  const companyUrl = getSafeHttpUrl(opportunity.company_website);
  const externalApplyUrl = getSafeHttpUrl(opportunity.apply_url);
  const userSkills = profile?.skills ?? [];
  const overlap =
    userSkills.length > 0
      ? computeSkillOverlap(userSkills, opportunity.skills_required)
      : null;

  const handleOpenApply = () => {
    if (!userId) {
      onRequireAuth();
      return;
    }
    setShowApplyForm(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationError = validateResumeFile(file);
    if (validationError) {
      setFormError(validationError);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      onRequireAuth();
      return;
    }
    setFormError(null);

    if (portfolioUrl.trim() && !getSafeHttpUrl(portfolioUrl)) {
      setFormError('Portfolio link must start with https:// or http://');
      return;
    }
    if (githubUrl.trim() && !getSafeHttpUrl(githubUrl)) {
      setFormError('GitHub link must start with https:// or http://');
      return;
    }

    setSubmitting(true);
    try {
      let resumePath = profile?.resume_path ?? null;
      let resumeFilename = profile?.resume_filename ?? null;

      if (selectedFile) {
        const uploaded = await uploadResume(userId, selectedFile);
        resumePath = uploaded.path;
        resumeFilename = uploaded.filename;

        if (saveAsDefaultResume) {
          await onProfileResumeUpdated({
            resume_path: uploaded.path,
            resume_filename: uploaded.filename,
            resume_size_bytes: uploaded.sizeBytes,
            resume_uploaded_at: uploaded.uploadedAt,
          });
        }
      }

      const application = await submitApplication({
        userId,
        opportunityId: opportunity.id,
        coverLetter,
        resumePath,
        resumeFilename,
        portfolioUrl,
        githubUrl,
      });

      onApplicationSubmitted(application);
      setShowApplyForm(false);
      onNotify(`Application submitted to ${opportunity.company}.`, 'success');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to submit your application right now.';
      setFormError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/35 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-opportunity-title"
        className="flex h-full w-full max-w-2xl flex-col bg-white border-l border-zinc-200"
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 font-display text-sm font-semibold text-zinc-700"
            >
              {getCompanyInitials(opportunity.company)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold text-zinc-900">
                  {opportunity.company}
                </p>
                {companyUrl && (
                  <a
                    href={companyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit ${opportunity.company} website`}
                    className="text-zinc-400 hover:text-blue-700 shrink-0"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
              <p className="truncate text-xs text-zinc-500">
                {OPPORTUNITY_TYPE_LABELS[opportunity.type]} · {WORK_MODE_LABELS[opportunity.work_mode]} · {opportunity.location}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(opportunity)}
              aria-label={isSaved ? 'Remove bookmark' : 'Save opportunity'}
              aria-pressed={isSaved}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                isSaved
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details panel"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 sm:px-8">
          <h2
            id="drawer-opportunity-title"
            className="font-display text-2xl font-semibold tracking-tight text-zinc-900 text-balance sm:text-3xl"
          >
            {opportunity.title}
          </h2>

          {/* Key facts grid */}
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-zinc-200 py-5 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-zinc-500">
                {opportunity.type === 'hackathon' ? 'Prize pool' : 'Compensation'}
              </dt>
              <dd className="mt-1 font-mono text-sm font-medium text-zinc-900 tabular-nums">
                {opportunity.compensation_label}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Duration</dt>
              <dd className="mt-1 text-sm font-medium text-zinc-900">
                {opportunity.duration_label || 'Flexible'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Deadline</dt>
              <dd
                className={`mt-1 font-mono text-sm tabular-nums ${
                  deadline.isExpired
                    ? 'text-red-700'
                    : deadline.isUrgent
                      ? 'text-amber-700'
                      : 'text-zinc-900'
                }`}
              >
                {formatShortDate(opportunity.deadline)}
              </dd>
            </div>
          </dl>

          {/* Deterministic skill overlap when user has added skills */}
          {overlap && opportunity.skills_required.length > 0 && (
            <section className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-sm font-semibold text-zinc-900">
                  Skill alignment with your profile
                </h3>
                <span className="font-mono text-xs font-medium text-blue-700 tabular-nums whitespace-nowrap">
                  {overlap.matched.length} of {opportunity.skills_required.length} matched
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-600">
                {overlap.matched.length > 0
                  ? `Matched: ${overlap.matched.join(', ')}.`
                  : 'None of the listed skills appear on your profile yet.'}
                {overlap.missing.length > 0 && ` To consider: ${overlap.missing.join(', ')}.`}
              </p>
            </section>
          )}

          {showApplyForm ? (
            <form onSubmit={handleSubmitApplication} className="mt-7 space-y-5">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
                <h3 className="font-display text-lg font-semibold text-zinc-900">
                  Submit application
                </h3>
                <button
                  type="button"
                  onClick={() => setShowApplyForm(false)}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
                >
                  Back to details
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-zinc-800">
                  Resume (PDF, DOC, DOCX · max 5 MB)
                </label>

                {profile?.resume_filename && !selectedFile && (
                  <div className="mt-2 flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-700">
                    <FileText className="h-4 w-4 shrink-0 text-zinc-500" />
                    <span className="truncate flex-1">
                      Using saved resume: <strong className="font-medium text-zinc-900">{profile.resume_filename}</strong>
                    </span>
                  </div>
                )}

                <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-700 transition-colors hover:border-blue-700 hover:text-blue-700">
                  <Upload className="h-4 w-4" />
                  <span className="truncate">
                    {selectedFile ? selectedFile.name : 'Upload a different resume'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                </label>

                {selectedFile && (
                  <label className="mt-2 flex items-center gap-2 text-xs text-zinc-600">
                    <input
                      type="checkbox"
                      checked={saveAsDefaultResume}
                      onChange={(e) => setSaveAsDefaultResume(e.target.checked)}
                      className="rounded border-zinc-300 text-blue-700 focus:ring-blue-700"
                    />
                    Save this resume to my profile for future applications
                  </label>
                )}
              </div>

              <div>
                <label htmlFor="apply-cover" className="block text-sm font-medium text-zinc-800">
                  Cover note
                </label>
                <textarea
                  id="apply-cover"
                  rows={4}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Share relevant projects, coursework, or why this opportunity excites you..."
                  className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="apply-github" className="block text-sm font-medium text-zinc-800">
                    GitHub URL
                  </label>
                  <input
                    id="apply-github"
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="apply-portfolio" className="block text-sm font-medium text-zinc-800">
                    Portfolio URL
                  </label>
                  <input
                    id="apply-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://yourportfolio.dev"
                    className="mt-1.5 w-full rounded-lg border border-zinc-300 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Submit application'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowApplyForm(false)}
                  className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-7 space-y-7 text-sm leading-relaxed text-zinc-700">
              <section>
                <h3 className="font-display text-base font-semibold text-zinc-900">Overview</h3>
                <p className="mt-2 whitespace-pre-line">{opportunity.description}</p>
              </section>

              {opportunity.responsibilities.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    What you will do
                  </h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
                    {opportunity.responsibilities.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {opportunity.requirements.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    What we look for
                  </h3>
                  <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
                    {opportunity.requirements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              )}

              {opportunity.eligibility && (
                <section>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Eligibility
                  </h3>
                  <p className="mt-2">{opportunity.eligibility}</p>
                </section>
              )}

              {opportunity.skills_required.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Skills &amp; tools
                  </h3>
                  <p className="mt-2 text-zinc-600">
                    {opportunity.skills_required.join(' · ')}
                  </p>
                </section>
              )}

              {opportunity.perks.length > 0 && (
                <section>
                  <h3 className="font-display text-base font-semibold text-zinc-900">
                    Highlights
                  </h3>
                  <p className="mt-2 text-zinc-600">{opportunity.perks.join(' · ')}</p>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Actions */}
        {!showApplyForm && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-4">
            {existingApplication ? (
              <div className="text-sm">
                <span className="font-medium text-emerald-700">Application submitted</span>
                <span className="mx-2 text-zinc-300">·</span>
                <span className="font-mono text-xs text-zinc-600 tabular-nums">
                  {formatShortDate(existingApplication.applied_at)}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenApply}
                disabled={deadline.isExpired}
                className="rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-zinc-300 whitespace-nowrap"
              >
                {deadline.isExpired
                  ? 'Applications closed'
                  : userId
                    ? 'Apply now'
                    : 'Sign in to apply'}
              </button>
            )}

            {externalApplyUrl && (
              <a
                href={externalApplyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:text-zinc-900 whitespace-nowrap"
              >
                <span>Company page</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
