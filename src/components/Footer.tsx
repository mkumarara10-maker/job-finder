import type { AppView } from '../types/database';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onOpenPostModal: () => void;
}

export function Footer({ onNavigate, onOpenPostModal }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-zinc-200 bg-zinc-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
        <div>
          <p className="font-display text-base font-bold tracking-tight text-zinc-900">
            VITGETJOB
          </p>
          <p className="mt-2 max-w-sm text-sm text-zinc-600">
            Curated internships, full-time engineering roles, freelance projects, and hackathons for university students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-zinc-600">
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="transition-colors hover:text-zinc-900 whitespace-nowrap"
          >
            Discover
          </button>
          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className="transition-colors hover:text-zinc-900 whitespace-nowrap"
          >
            Saved
          </button>
          <button
            type="button"
            onClick={() => onNavigate('applications')}
            className="transition-colors hover:text-zinc-900 whitespace-nowrap"
          >
            Applications
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="transition-colors hover:text-zinc-900 whitespace-nowrap"
          >
            Profile
          </button>
          <button
            type="button"
            onClick={onOpenPostModal}
            className="font-medium text-blue-700 transition-colors hover:text-blue-800 whitespace-nowrap"
          >
            Post an opportunity
          </button>
        </div>
      </div>
      <div className="border-t border-zinc-200">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} VITGETJOB. All rights reserved.</p>
          <p>Built for student careers and campus builders.</p>
        </div>
      </div>
    </footer>
  );
}
