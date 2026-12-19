import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppView, Profile } from '../types/database';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  userEmail: string | null;
  profile: Profile | null;
  savedCount: number;
  applicationCount: number;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'saved', label: 'Saved' },
  { id: 'applications', label: 'Applications' },
  { id: 'profile', label: 'Profile' },
];

export function Navbar({
  activeView,
  onNavigate,
  userEmail,
  profile,
  savedCount,
  applicationCount,
  onOpenAuth,
  onSignOut,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  const displayName = profile?.full_name?.trim() || userEmail?.split('@')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('discover')}
          className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
        >
          VITGETJOB
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            const suffix =
              item.id === 'saved' && savedCount > 0
                ? ` (${savedCount})`
                : item.id === 'applications' && applicationCount > 0
                  ? ` (${applicationCount})`
                  : '';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'text-zinc-900'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <span>{item.label}</span>
                {suffix && (
                  <span className="font-mono text-xs text-zinc-500 tabular-nums">{suffix}</span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[19px] h-[2px] bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {userEmail ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${displayName} (${userEmail})`}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-800 transition-colors hover:border-zinc-300 hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 md:hidden shrink-0"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-100 text-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'saved' && savedCount > 0 && (
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">{savedCount}</span>
                  )}
                  {item.id === 'applications' && applicationCount > 0 && (
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {applicationCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
          <div className="mt-4 border-t border-zinc-100 pt-4">
            {userEmail ? (
              <div className="flex items-center justify-between gap-3 px-1">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-900">{displayName}</p>
                  <p className="truncate text-xs text-zinc-500">{userEmail}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onSignOut();
                  }}
                  className="rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-800 whitespace-nowrap shrink-0"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth();
                }}
                className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
