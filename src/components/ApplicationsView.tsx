import { Fragment, useMemo, useState } from 'react';
import { ExternalLink, FileText, Trash2 } from 'lucide-react';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_STYLES,
  OPPORTUNITY_TYPE_LABELS,
  formatShortDate,
  getSafeHttpUrl,
} from '../lib/format';
import { createResumeSignedUrl } from '../services/api';
import { SetupNotice } from './SetupNotice';
import type { Application, ApplicationStatus, Opportunity } from '../types/database';

interface ApplicationsViewProps {
  userId: string | null;
  applications: Application[];
  loading: boolean;
  schemaMissing: boolean;
  onRetry: () => void;
  onRequireAuth: () => void;
  onBrowse: () => void;
  onSelectOpportunity: (opportunity: Opportunity) => void;
  onUpdateApplication: (
    applicationId: string,
    updates: { status?: ApplicationStatus; personal_notes?: string }
  ) => Promise<void>;
  onDeleteApplication: (applicationId: string) => Promise<void>;
  onNotify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
}

const STATUS_FILTERS: { id: 'all' | ApplicationStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'applied', label: 'Applied' },
  { id: 'reviewing', label: 'Reviewing' },
  { id: 'shortlisted', label: 'Shortlisted' },
  { id: 'interview', label: 'Interview' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'withdrawn', label: 'Withdrawn' },
];

export function ApplicationsView({
  userId,
  applications,
  loading,
  schemaMissing,
  onRetry,
  onRequireAuth,
  onBrowse,
  onSelectOpportunity,
  onUpdateApplication,
  onDeleteApplication,
  onNotify,
}: ApplicationsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: applications.length };
    for (const app of applications) {
      map[app.status] = (map[app.status] ?? 0) + 1;
    }
    return map;
  }, [applications]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return applications;
    return applications.filter((app) => app.status === statusFilter);
  }, [applications, statusFilter]);

  const handleOpenResume = async (resumePath: string) => {
    try {
      const signedUrl = await createResumeSignedUrl(resumePath);
      const link = document.createElement('a');
      link.href = signedUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Unable to open resume file.',
        'error'
      );
    }
  };

  const toggleExpand = (app: Application) => {
    if (expandedId === app.id) {
      setExpandedId(null);
    } else {
      setExpandedId(app.id);
      setNotesDraft(app.personal_notes ?? '');
    }
  };

  const handleSaveNotes = async (appId: string) => {
    setBusyId(appId);
    try {
      await onUpdateApplication(appId, { personal_notes: notesDraft });
      onNotify('Application notes updated.', 'success');
    } catch {
      onNotify('Failed to save notes.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdraw = async (app: Application) => {
    setBusyId(app.id);
    try {
      await onUpdateApplication(app.id, { status: 'withdrawn' });
      onNotify('Application marked as withdrawn.', 'neutral');
    } catch {
      onNotify('Could not update application status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (appId: string) => {
    setBusyId(appId);
    try {
      await onDeleteApplication(appId);
      setExpandedId(null);
      onNotify('Application removed.', 'neutral');
    } catch {
      onNotify('Could not remove application.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
          Applications
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Track submitted roles, interview notes, and attached resumes in one ledger.
        </p>
      </div>

      {schemaMissing ? (
        <div className="mt-6">
          <SetupNotice onRetry={onRetry} />
        </div>
      ) : !userId ? (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-zinc-900">
            Sign in to track your applications
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600">
            Every application you submit is stored securely in Supabase with Row Level Security.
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
        <div className="mt-6 space-y-2">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-12 w-full rounded bg-zinc-100 animate-pulse" />
          ))}
        </div>
      ) : applications.length === 0 ? (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-zinc-900">
            No applications submitted yet
          </p>
          <p className="mt-1 text-sm text-zinc-600">
            Open any opportunity to apply with your profile and resume.
          </p>
          <button
            type="button"
            onClick={onBrowse}
            className="mt-5 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Explore opportunities
          </button>
        </div>
      ) : (
        <>
          {/* Status Filter Strip */}
          <div className="mt-6 flex overflow-x-auto rounded-lg bg-zinc-100 p-1 sm:inline-flex">
            {STATUS_FILTERS.map((tab) => {
              const active = statusFilter === tab.id;
              const count = counts[tab.id] ?? 0;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                  {count > 0 && (
                    <span className="ml-1 font-mono text-[11px] text-zinc-400 tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* High-Density Data Table */}
          <div className="mt-5 overflow-x-auto rounded-xl border border-zinc-200">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-500">
                  <th className="px-4 py-3">Role &amp; Organization</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Resume</th>
                  <th className="px-4 py-3 text-right">Applied</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 bg-white">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-zinc-500">
                      No applications in this status.
                    </td>
                  </tr>
                ) : (
                  filtered.map((app) => {
                    const opp = app.opportunity;
                    const expanded = expandedId === app.id;
                    const portfolioHref = getSafeHttpUrl(app.portfolio_url);
                    const githubHref = getSafeHttpUrl(app.github_url);

                    return (
                      <Fragment key={app.id}>
                        <tr className="transition-colors hover:bg-zinc-50/70">
                          <td className="px-4 py-3">
                            {opp ? (
                              <button
                                type="button"
                                onClick={() => onSelectOpportunity(opp)}
                                className="font-medium text-zinc-900 hover:text-blue-700 text-left"
                              >
                                {opp.title}
                              </button>
                            ) : (
                              <span className="font-medium text-zinc-700">Opportunity</span>
                            )}
                            <p className="text-xs text-zinc-500">
                              {opp?.company ?? 'Unknown organization'}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-600 whitespace-nowrap">
                            {opp ? OPPORTUNITY_TYPE_LABELS[opp.type] : '—'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`text-xs ${APPLICATION_STATUS_STYLES[app.status]}`}>
                              {APPLICATION_STATUS_LABELS[app.status]}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {app.resume_path ? (
                              <button
                                type="button"
                                onClick={() => void handleOpenResume(app.resume_path!)}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span className="max-w-[140px] truncate">
                                  {app.resume_filename || 'View resume'}
                                </span>
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">None</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs text-zinc-600 tabular-nums whitespace-nowrap">
                            {formatShortDate(app.applied_at)}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleExpand(app)}
                              className="text-xs font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-4 hover:text-blue-700"
                            >
                              {expanded ? 'Hide' : 'Manage'}
                            </button>
                          </td>
                        </tr>

                        {expanded && (
                          <tr className="bg-zinc-50">
                            <td colSpan={6} className="px-6 py-5">
                              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                                <div className="space-y-3 text-sm">
                                  <div>
                                    <p className="text-xs font-medium text-zinc-500">Cover note</p>
                                    <p className="mt-1 whitespace-pre-line text-zinc-700">
                                      {app.cover_letter || 'No cover note attached.'}
                                    </p>
                                  </div>

                                  {(githubHref || portfolioHref) && (
                                    <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                                      {githubHref && (
                                        <a
                                          href={githubHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                                        >
                                          GitHub <ExternalLink className="h-3 w-3" />
                                        </a>
                                      )}
                                      {portfolioHref && (
                                        <a
                                          href={portfolioHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline"
                                        >
                                          Portfolio <ExternalLink className="h-3 w-3" />
                                        </a>
                                      )}
                                    </div>
                                  )}
                                </div>

                                <div className="space-y-3">
                                  <label
                                    htmlFor={`notes-${app.id}`}
                                    className="block text-xs font-medium text-zinc-500"
                                  >
                                    Personal tracking notes
                                  </label>
                                  <textarea
                                    id={`notes-${app.id}`}
                                    rows={3}
                                    value={notesDraft}
                                    onChange={(e) => setNotesDraft(e.target.value)}
                                    placeholder="Interview dates, recruiter follow-ups, technical prep..."
                                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                                  />
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={busyId === app.id}
                                        onClick={() => void handleSaveNotes(app.id)}
                                        className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                                      >
                                        Save notes
                                      </button>
                                      {app.status !== 'withdrawn' && (
                                        <button
                                          type="button"
                                          disabled={busyId === app.id}
                                          onClick={() => void handleWithdraw(app)}
                                          className="rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                                        >
                                          Withdraw
                                        </button>
                                      )}
                                    </div>

                                    <button
                                      type="button"
                                      disabled={busyId === app.id}
                                      onClick={() => void handleDelete(app.id)}
                                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
