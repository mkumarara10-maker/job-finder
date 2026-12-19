import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import {
  OPPORTUNITY_TYPE_LABELS,
  WORK_MODE_LABELS,
  formatDeadlineRelative,
} from '../lib/format';
import { SetupNotice } from './SetupNotice';
import type { Opportunity, SavedOpportunity } from '../types/database';

interface SavedViewProps {
  userId: string | null;
  savedItems: SavedOpportunity[];
  loading: boolean;
  schemaMissing: boolean;
  appliedIds: Set<string>;
  onRetry: () => void;
  onRequireAuth: () => void;
  onBrowse: () => void;
  onSelectOpportunity: (opportunity: Opportunity) => void;
  onRemoveSaved: (opportunity: Opportunity) => void;
  onSaveNotes: (opportunityId: string, notes: string) => Promise<void>;
}

export function SavedView({
  userId,
  savedItems,
  loading,
  schemaMissing,
  appliedIds,
  onRetry,
  onRequireAuth,
  onBrowse,
  onSelectOpportunity,
  onRemoveSaved,
  onSaveNotes,
}: SavedViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const startEdit = (item: SavedOpportunity) => {
    setEditingId(item.opportunity_id);
    setNoteDraft(item.notes ?? '');
  };

  const commitNote = async (opportunityId: string) => {
    setSavingNote(true);
    try {
      await onSaveNotes(opportunityId, noteDraft);
      setEditingId(null);
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <div className="border-b border-zinc-200 pb-5">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-900">
          Saved opportunities
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Keep track of roles and hackathons you want to revisit before applying.
        </p>
      </div>

      {schemaMissing ? (
        <div className="mt-6">
          <SetupNotice onRetry={onRetry} />
        </div>
      ) : !userId ? (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-zinc-900">
            Sign in to view saved roles
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600">
            Your bookmarked internships, jobs, freelance sprints, and hackathons are synced privately to your Supabase account.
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
        <div className="mt-4 divide-y divide-zinc-200">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-2 py-6">
              <div className="h-3 w-40 rounded bg-zinc-100 animate-pulse" />
              <div className="h-5 w-64 rounded bg-zinc-100 animate-pulse" />
            </div>
          ))}
        </div>
      ) : savedItems.length === 0 ? (
        <div className="mt-8 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-14 text-center">
          <Bookmark className="mx-auto h-6 w-6 text-zinc-400" />
          <p className="mt-3 font-display text-lg font-semibold text-zinc-900">
            Nothing saved yet
          </p>
          <p className="mt-1 text-sm text-zinc-600">
            Bookmark any listing in Discover to compare deadlines and prepare your application.
          </p>
          <button
            type="button"
            onClick={onBrowse}
            className="mt-5 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Browse opportunities
          </button>
        </div>
      ) : (
        <div className="divide-y divide-zinc-200">
          {savedItems.map((saved) => {
            const opp = saved.opportunity;
            if (!opp) return null;
            const deadline = formatDeadlineRelative(opp.deadline);
            const applied = appliedIds.has(opp.id);
            const isEditing = editingId === opp.id;

            return (
              <article key={saved.id} className="py-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-zinc-500">
                      <span className="font-medium text-zinc-700">{opp.company}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{OPPORTUNITY_TYPE_LABELS[opp.type]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{WORK_MODE_LABELS[opp.work_mode]}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{opp.location}</span>
                      {applied && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-medium text-emerald-700">Applied</span>
                        </>
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectOpportunity(opp)}
                      className="mt-1 text-left font-display text-lg font-semibold text-zinc-900 transition-colors hover:text-blue-700"
                    >
                      {opp.title}
                    </button>
                    <p className="mt-1 font-mono text-xs text-zinc-600 tabular-nums">
                      {opp.compensation_label}
                      <span aria-hidden="true"> · </span>
                      <span
                        className={
                          deadline.isExpired
                            ? 'text-red-700'
                            : deadline.isUrgent
                              ? 'text-amber-700'
                              : 'text-zinc-500'
                        }
                      >
                        {deadline.label}
                      </span>
                    </p>

                    {isEditing ? (
                      <div className="mt-3 max-w-xl space-y-2">
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add preparation notes, referral contacts, or reminders..."
                          className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 focus:border-blue-700 focus:outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingNote}
                            onClick={() => void commitNote(opp.id)}
                            className="rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                          >
                            {savingNote ? 'Saving...' : 'Save note'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-zinc-200 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : saved.notes ? (
                      <p className="mt-2 max-w-xl text-sm text-zinc-600">
                        Note: {saved.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectOpportunity(opp)}
                      className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
                    >
                      {applied ? 'View details' : 'Review & apply'}
                    </button>
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(saved)}
                        className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 whitespace-nowrap"
                      >
                        {saved.notes ? 'Edit note' : 'Add note'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(opp)}
                      className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
