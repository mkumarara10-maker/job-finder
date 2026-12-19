import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { getSafeHttpUrl, parseCommaOrLineList, parseLineList } from '../lib/format';
import { createOpportunity } from '../services/api';
import type { Opportunity, OpportunityType, WorkMode } from '../types/database';

interface PostOpportunityModalProps {
  open: boolean;
  userId: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onCreated: (opportunity: Opportunity) => void;
}

export function PostOpportunityModal({
  open,
  userId,
  onClose,
  onRequireAuth,
  onCreated,
}: PostOpportunityModalProps) {
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [type, setType] = useState<OpportunityType>('internship');
  const [workMode, setWorkMode] = useState<WorkMode>('remote');
  const [location, setLocation] = useState('Remote');
  const [compensationLabel, setCompensationLabel] = useState('');
  const [durationLabel, setDurationLabel] = useState('');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [responsibilitiesText, setResponsibilitiesText] = useState('');
  const [eligibility, setEligibility] = useState('');
  const [applyUrl, setApplyUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const resetForm = () => {
    setTitle('');
    setCompany('');
    setCompanyWebsite('');
    setType('internship');
    setWorkMode('remote');
    setLocation('Remote');
    setCompensationLabel('');
    setDurationLabel('');
    setDeadline('');
    setDescription('');
    setSkillsText('');
    setRequirementsText('');
    setResponsibilitiesText('');
    setEligibility('');
    setApplyUrl('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      onRequireAuth();
      return;
    }
    setError(null);

    if (companyWebsite.trim() && !getSafeHttpUrl(companyWebsite)) {
      setError('Company website must start with https:// or http://');
      return;
    }
    if (applyUrl.trim() && !getSafeHttpUrl(applyUrl)) {
      setError('External apply URL must start with https:// or http://');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createOpportunity(userId, {
        title,
        company,
        company_website: companyWebsite,
        type,
        work_mode: workMode,
        location: location.trim() || (workMode === 'remote' ? 'Remote' : 'Bengaluru, India'),
        compensation_label: compensationLabel.trim() || 'Competitive',
        duration_label: durationLabel,
        deadline: deadline || undefined,
        description,
        skills_required: parseCommaOrLineList(skillsText),
        requirements: parseLineList(requirementsText),
        responsibilities: parseLineList(responsibilitiesText),
        perks: [],
        eligibility,
        apply_url: applyUrl,
      });
      onCreated(created);
      resetForm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish opportunity.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-opp-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4">
          <h2 id="post-opp-title" className="font-display text-xl font-semibold text-zinc-900">
            Post an opportunity
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-title" className="block text-sm font-medium text-zinc-800">
                Title
              </label>
              <input
                id="post-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Backend Engineering Intern"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-company" className="block text-sm font-medium text-zinc-800">
                Company or organizer
              </label>
              <input
                id="post-company"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="VIT Innovation Club"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="post-type" className="block text-sm font-medium text-zinc-800">
                Type
              </label>
              <select
                id="post-type"
                value={type}
                onChange={(e) => setType(e.target.value as OpportunityType)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              >
                <option value="internship">Internship</option>
                <option value="full_time">Full-Time</option>
                <option value="freelance">Freelance</option>
                <option value="hackathon">Hackathon</option>
              </select>
            </div>
            <div>
              <label htmlFor="post-mode" className="block text-sm font-medium text-zinc-800">
                Work mode
              </label>
              <select
                id="post-mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as WorkMode)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              >
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="on_site">On-site</option>
              </select>
            </div>
            <div>
              <label htmlFor="post-location" className="block text-sm font-medium text-zinc-800">
                Location
              </label>
              <input
                id="post-location"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru / Remote"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="post-comp" className="block text-sm font-medium text-zinc-800">
                Stipend / Salary / Prize
              </label>
              <input
                id="post-comp"
                required
                value={compensationLabel}
                onChange={(e) => setCompensationLabel(e.target.value)}
                placeholder="₹35,000 / month"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-duration" className="block text-sm font-medium text-zinc-800">
                Duration
              </label>
              <input
                id="post-duration"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder="3 months"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-deadline" className="block text-sm font-medium text-zinc-800">
                Deadline
              </label>
              <input
                id="post-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="post-desc" className="block text-sm font-medium text-zinc-800">
              Overview
            </label>
            <textarea
              id="post-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the role, project scope, or hackathon themes..."
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="post-skills" className="block text-sm font-medium text-zinc-800">
              Required skills (comma-separated)
            </label>
            <input
              id="post-skills"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="TypeScript, React, PostgreSQL"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-resp" className="block text-sm font-medium text-zinc-800">
                Responsibilities (one per line)
              </label>
              <textarea
                id="post-resp"
                rows={3}
                value={responsibilitiesText}
                onChange={(e) => setResponsibilitiesText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-req" className="block text-sm font-medium text-zinc-800">
                Requirements (one per line)
              </label>
              <textarea
                id="post-req"
                rows={3}
                value={requirementsText}
                onChange={(e) => setRequirementsText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="post-elig" className="block text-sm font-medium text-zinc-800">
                Eligibility
              </label>
              <input
                id="post-elig"
                value={eligibility}
                onChange={(e) => setEligibility(e.target.value)}
                placeholder="2027 / 2028 batch"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-web" className="block text-sm font-medium text-zinc-800">
                Website URL
              </label>
              <input
                id="post-web"
                type="url"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
                placeholder="https://company.com"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="post-apply" className="block text-sm font-medium text-zinc-800">
                External apply URL
              </label>
              <input
                id="post-apply"
                type="url"
                value={applyUrl}
                onChange={(e) => setApplyUrl(e.target.value)}
                placeholder="https://company.com/apply"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-blue-700 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-zinc-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {submitting ? 'Publishing...' : 'Publish listing'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
