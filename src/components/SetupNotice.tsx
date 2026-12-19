import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import dbSchemaSql from '../../db/schema.sql?raw';
import { SUPABASE_SQL_EDITOR_URL, isSupabaseConfigured } from '../lib/supabase';

interface SetupNoticeProps {
  onRetry: () => void;
}

export function SetupNotice({ onRetry }: SetupNoticeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(dbSchemaSql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 sm:p-8">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-blue-700">Database setup required</p>
        <h3 className="mt-2 font-display text-xl font-semibold text-zinc-900">
          Run db/schema.sql in Supabase
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-zinc-600">
          {isSupabaseConfigured
            ? 'Your Supabase project is connected. Copy and run db/schema.sql in the Supabase SQL Editor to create all tables, the signup profile trigger, Row Level Security, storage buckets, and starter listings.'
            : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your environment, then run db/schema.sql in Supabase.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-800 whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'db/schema.sql copied' : 'Copy db/schema.sql'}</span>
          </button>

          <a
            href={SUPABASE_SQL_EDITOR_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
          >
            <span>Open SQL Editor</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <div className="mt-5 flex items-center justify-between gap-4 border-t border-zinc-200 pt-4">
          <p className="text-xs text-zinc-500">
            Includes automatic profile creation on user signup, indexes, RLS, private resume storage, and starter opportunities.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-semibold text-zinc-900 underline underline-offset-4 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            Check again
          </button>
        </div>
      </div>
    </div>
  );
}
