import { useMemo, useState } from 'react';
import { Briefcase, Code2, Laptop, Plus, Search, X } from 'lucide-react';
import { OPPORTUNITY_TYPE_LABELS } from '../lib/format';
import { OpportunityRow } from './OpportunityRow';
import { SetupNotice } from './SetupNotice';
import type { Opportunity, OpportunityType, WorkMode } from '../types/database';

const HERO_IMAGE = '/src/assets/images/hero_campus_studio_1797695765396.jpg';
const SPOTLIGHT_INTERNSHIP = '/src/assets/images/spotlight_internship_1797695764406.jpg';
const SPOTLIGHT_FREELANCE = '/src/assets/images/spotlight_freelance_1797695765105.jpg';
const SPOTLIGHT_HACKATHON = '/src/assets/images/spotlight_hackathon_1797695765211.jpg';

type CategoryFilter = 'all' | OpportunityType;
type SortOption = 'featured' | 'newest' | 'deadline';

interface DiscoveryViewProps {
  opportunities: Opportunity[];
  loading: boolean;
  error: string | null;
  schemaMissing: boolean;
  savedIds: Set<string>;
  appliedIds: Set<string>;
  userSkills: string[];
  onRetry: () => void;
  onSelectOpportunity: (opportunity: Opportunity) => void;
  onToggleSave: (opportunity: Opportunity) => void;
  onOpenPostModal: () => void;
}

const CATEGORY_TABS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'internship', label: 'Internships' },
  { id: 'full_time', label: 'Full-Time' },
  { id: 'freelance', label: 'Freelance' },
  { id: 'hackathon', label: 'Hackathons' },
];

function ImageWithFallback({
  src,
  alt,
  className,
  fallbackLabel,
  fallbackIcon,
}: {
  src: string;
  alt: string;
  className: string;
  fallbackLabel: string;
  fallbackIcon: React.ReactNode;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-zinc-100 text-zinc-500 ${className}`}
      >
        {fallbackIcon}
        <span className="text-xs font-medium">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function DiscoveryView({
  opportunities,
  loading,
  error,
  schemaMissing,
  savedIds,
  appliedIds,
  userSkills,
  onRetry,
  onSelectOpportunity,
  onToggleSave,
  onOpenPostModal,
}: DiscoveryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [workMode, setWorkMode] = useState<'all' | WorkMode>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  const stats = useMemo(() => {
    const activeCount = opportunities.length;
    const internshipCount = opportunities.filter((o) => o.type === 'internship').length;
    const hackathonCount = opportunities.filter((o) => o.type === 'hackathon').length;
    const remoteCount = opportunities.filter((o) => o.work_mode === 'remote').length;
    const partnerCount = new Set(opportunities.map((o) => o.company.toLowerCase())).size;
    return { activeCount, internshipCount, hackathonCount, remoteCount, partnerCount };
  }, [opportunities]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = opportunities.filter((item) => {
      if (category !== 'all' && item.type !== category) return false;
      if (workMode !== 'all' && item.work_mode !== workMode) return false;
      if (!q) return true;
      const haystack = [
        item.title,
        item.company,
        item.location,
        item.description,
        ...item.skills_required,
        OPPORTUNITY_TYPE_LABELS[item.type],
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'deadline') {
        const at = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const bt = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return at - bt;
      }
      if (sortBy === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (a.is_featured !== b.is_featured) return a.is_featured ? -1 : 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [opportunities, searchQuery, category, workMode, sortBy]);

  const jumpToCategory = (next: CategoryFilter) => {
    setCategory(next);
    document.getElementById('opportunities-feed')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div>
      {/* Hero Band — balanced 2-column split */}
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 sm:pt-14 sm:pb-16 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-blue-700">Student career directory</p>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-zinc-900 text-balance sm:text-5xl">
              Find internships, roles, freelance work, and hackathons.
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-zinc-600">
              A calm, verified workspace for students to discover high-signal opportunities, track applications, and keep one up-to-date resume ready.
            </p>

            {/* Primary search bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                document
                  .getElementById('opportunities-feed')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="mt-7 flex flex-col gap-2.5 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search role, company, or skill..."
                  aria-label="Search opportunities"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white pl-10 pr-9 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-400 hover:text-zinc-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="h-11 rounded-lg bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0"
              >
                Explore roles
              </button>
            </form>

            {/* Subtle secondary quick category row */}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-500">
              <span>Browse directly:</span>
              {(['internship', 'full_time', 'freelance', 'hackathon'] as OpportunityType[]).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => jumpToCategory(type)}
                    className="font-medium text-zinc-800 underline decoration-zinc-300 underline-offset-4 transition-colors hover:text-blue-700 hover:decoration-blue-700"
                  >
                    {OPPORTUNITY_TYPE_LABELS[type]}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-72 w-full overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 sm:h-80 lg:h-full lg:min-h-[380px]">
              <ImageWithFallback
                src={HERO_IMAGE}
                alt="University students collaborating at a bright minimal career studio"
                className="h-full w-full object-cover"
                fallbackLabel="VITGETJOB Campus Studio"
                fallbackIcon={<Briefcase className="h-8 w-8" />}
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column summary strip directly below hero split */}
        <dl className="mt-10 grid grid-cols-2 border-y border-zinc-200 sm:mt-12 lg:grid-cols-4">
          {[
            { label: 'Active opportunities', value: stats.activeCount },
            { label: 'Remote friendly', value: stats.remoteCount },
            { label: 'Hackathons', value: stats.hackathonCount },
            { label: 'Hiring partners', value: stats.partnerCount },
          ].map((metric, idx) => (
            <div
              key={metric.label}
              className={`py-5 ${
                idx % 2 === 1 ? 'border-l border-zinc-200 pl-6' : 'pr-6'
              } ${
                idx >= 2 ? 'border-t border-zinc-200 lg:border-t-0 lg:border-l lg:pl-6' : ''
              }`}
            >
              <dt className="text-xs text-zinc-500">{metric.label}</dt>
              <dd className="mt-1 font-mono text-2xl font-medium text-zinc-900 tabular-nums">
                {loading ? '—' : metric.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Main Opportunity Directory */}
      <section
        id="opportunities-feed"
        className="mx-auto max-w-6xl scroll-mt-20 px-4 py-4 sm:px-6 lg:px-8"
      >
        <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              Open opportunities
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              {loading
                ? 'Loading listings from Supabase...'
                : `${filtered.length} ${filtered.length === 1 ? 'listing' : 'listings'} available`}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPostModal}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:bg-zinc-50 sm:self-auto whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Post opportunity</span>
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Interactive segmented filter tabs */}
          <div
            role="tablist"
            aria-label="Filter by opportunity type"
            className="inline-flex w-full overflow-x-auto rounded-lg bg-zinc-100 p-1 lg:w-auto"
          >
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`flex-1 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 lg:flex-initial ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter by work mode"
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value as 'all' | WorkMode)}
              className="h-9 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-blue-700 focus:outline-none"
            >
              <option value="all">All modes</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="on_site">On-site</option>
            </select>

            <select
              aria-label="Sort opportunities"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 focus:border-blue-700 focus:outline-none"
            >
              <option value="featured">Sort: Featured</option>
              <option value="deadline">Sort: Deadline soonest</option>
              <option value="newest">Sort: Newest</option>
            </select>

            {(category !== 'all' || workMode !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setWorkMode('all');
                  setSearchQuery('');
                }}
                className="px-2 text-xs font-medium text-zinc-500 hover:text-zinc-900 whitespace-nowrap"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>

        {/* Listings Area */}
        <div className="mt-4">
          {schemaMissing ? (
            <div className="pt-4">
              <SetupNotice onRetry={onRetry} />
            </div>
          ) : loading ? (
            <div aria-busy="true" className="divide-y divide-zinc-200 border-t border-zinc-200 mt-2">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex gap-4 py-6">
                  <div className="h-11 w-11 shrink-0 rounded-lg bg-zinc-100 animate-pulse" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-3 w-48 rounded bg-zinc-100 animate-pulse" />
                    <div className="h-5 w-72 max-w-full rounded bg-zinc-100 animate-pulse" />
                    <div className="h-4 w-full max-w-xl rounded bg-zinc-100 animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
              <p className="font-medium">Unable to load opportunities</p>
              <p className="mt-1 text-red-800">{error}</p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-900 hover:bg-red-50"
              >
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 px-6 py-12 text-center">
              <p className="font-display text-lg font-semibold text-zinc-900">
                No matching opportunities
              </p>
              <p className="mt-1 text-sm text-zinc-600">
                Try clearing your search or switching category filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setWorkMode('all');
                  setSearchQuery('');
                }}
                className="mt-5 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Show all opportunities
              </button>
            </div>
          ) : (
            <div className="mt-2 border-t border-zinc-200">
              {filtered.map((item) => (
                <OpportunityRow
                  key={item.id}
                  opportunity={item}
                  isSaved={savedIds.has(item.id)}
                  isApplied={appliedIds.has(item.id)}
                  userSkills={userSkills}
                  onSelect={onSelectOpportunity}
                  onToggleSave={onToggleSave}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Editorial Tracks Trio */}
      <section className="mx-auto max-w-6xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-900">
              Explore by track
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Jump straight into the format that fits your current semester.
            </p>
          </div>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              type: 'internship' as OpportunityType,
              title: 'Internships & PPO tracks',
              copy: 'Summer and 6-month roles across product engineering, design systems, and applied ML.',
              img: SPOTLIGHT_INTERNSHIP,
              alt: 'Minimal sunlit software engineering desk',
              icon: <Briefcase className="h-6 w-6" />,
            },
            {
              type: 'freelance' as OpportunityType,
              title: 'Freelance & project sprints',
              copy: 'Fixed-scope engagements where student builders ship real client software and build portfolios.',
              img: SPOTLIGHT_FREELANCE,
              alt: 'Independent developer desk overlooking trees',
              icon: <Laptop className="h-6 w-6" />,
            },
            {
              type: 'hackathon' as OpportunityType,
              title: 'Hackathons & buildathons',
              copy: 'Campus and global engineering marathons with prize pools, credits, and fast-track interviews.',
              img: SPOTLIGHT_HACKATHON,
              alt: 'Student teams building during a twilight hackathon',
              icon: <Code2 className="h-6 w-6" />,
            },
          ].map((track) => (
            <button
              key={track.type}
              type="button"
              onClick={() => jumpToCategory(track.type)}
              className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white text-left transition-colors hover:border-zinc-300"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100">
                <ImageWithFallback
                  src={track.img}
                  alt={track.alt}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  fallbackLabel={track.title}
                  fallbackIcon={track.icon}
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="font-display text-lg font-semibold text-zinc-900 group-hover:text-blue-700 transition-colors">
                  {track.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{track.copy}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
