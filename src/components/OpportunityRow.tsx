import { Bookmark, ChevronRight } from 'lucide-react';
import {
  OPPORTUNITY_TYPE_LABELS,
  WORK_MODE_LABELS,
  computeSkillOverlap,
  formatDeadlineRelative,
  getCompanyInitials,
} from '../lib/format';
import type { Opportunity } from '../types/database';

interface OpportunityRowProps {
  opportunity: Opportunity;
  isSaved: boolean;
  isApplied: boolean;
  userSkills: string[];
  onSelect: (opportunity: Opportunity) => void;
  onToggleSave: (opportunity: Opportunity) => void;
}

export function OpportunityRow({
  opportunity,
  isSaved,
  isApplied,
  userSkills,
  onSelect,
  onToggleSave,
}: OpportunityRowProps) {
  const deadline = formatDeadlineRelative(opportunity.deadline);
  const initials = getCompanyInitials(opportunity.company);
  const overlap =
    userSkills.length > 0
      ? computeSkillOverlap(userSkills, opportunity.skills_required)
      : null;

  return (
    <article
      className="group relative flex flex-col gap-4 border-b border-zinc-200 py-5 transition-colors hover:bg-zinc-50/70 sm:flex-row sm:items-start sm:justify-between sm:px-3"
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(opportunity)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(opportunity);
          }
        }}
        className="flex min-w-0 flex-1 items-start gap-4 text-left focus:outline-none"
      >
        {/* Minimal company monogram */}
        <div
          aria-hidden="true"
          className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 font-display text-sm font-semibold text-zinc-700"
        >
          {initials}
        </div>

        <div className="min-w-0 flex-1">
          {/* Quiet single-line metadata kicker (zero pills) */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
            <span className="font-medium text-zinc-700">{opportunity.company}</span>
            <span aria-hidden="true">·</span>
            <span>{OPPORTUNITY_TYPE_LABELS[opportunity.type]}</span>
            <span aria-hidden="true">·</span>
            <span>{WORK_MODE_LABELS[opportunity.work_mode]}</span>
            <span aria-hidden="true">·</span>
            <span>{opportunity.location}</span>
          </div>

          {/* Primary title */}
          <h3 className="mt-1 text-base font-semibold tracking-tight text-zinc-900 transition-colors group-hover:text-blue-700 sm:text-lg">
            {opportunity.title}
          </h3>

          {/* Concise summary */}
          <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-relaxed text-zinc-600">
            {opportunity.description}
          </p>

          {/* Unboxed skill list & real overlap hint */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
            {opportunity.skills_required.slice(0, 5).map((skill, idx) => (
              <span key={skill} className="inline-flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true">/</span>}
                <span>{skill}</span>
              </span>
            ))}
            {overlap && overlap.matched.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-blue-700 tabular-nums">
                  {overlap.matched.length}/{opportunity.skills_required.length} skill match
                </span>
              </>
            )}
            {isApplied && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-emerald-700">Applied</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Right column: tabular compensation, deadline, and bookmark control */}
      <div className="flex shrink-0 items-center justify-between gap-4 pl-15 sm:flex-col sm:items-end sm:justify-start sm:gap-2 sm:pl-0">
        <div className="sm:text-right">
          <p className="font-mono text-sm font-medium text-zinc-900 tabular-nums whitespace-nowrap">
            {opportunity.compensation_label}
          </p>
          <p
            className={`mt-0.5 font-mono text-xs tabular-nums whitespace-nowrap ${
              deadline.isExpired
                ? 'text-red-700'
                : deadline.isUrgent
                  ? 'text-amber-700'
                  : 'text-zinc-500'
            }`}
          >
            {deadline.label}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(opportunity);
            }}
            aria-label={isSaved ? 'Remove from saved opportunities' : 'Save opportunity'}
            aria-pressed={isSaved}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isSaved
                ? 'border-blue-200 bg-blue-50 text-blue-700'
                : 'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-900'
            }`}
          >
            <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            onClick={() => onSelect(opportunity)}
            aria-label={`View details for ${opportunity.title}`}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-50 whitespace-nowrap"
          >
            <span>Details</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
