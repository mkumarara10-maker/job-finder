# VITGETJOB — Supabase Backend Setup

This project uses **Supabase** (PostgreSQL, Auth, Storage, and Row Level Security).

## Connected Project
- **Dashboard**: `https://supabase.com/dashboard/project/eezvqorxijizvlrquixv/settings/api-keys`
- **API URL**: `https://eezvqorxijizvlrquixv.supabase.co`

## 1. Environment Variables
Add these to your local `.env.local` or deployment environment (see `.env.example`):

```bash
VITE_SUPABASE_URL="https://eezvqorxijizvlrquixv.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your_publishable_key"
```

## 2. Run SQL Schema
Open the **SQL Editor** in your Supabase dashboard and run the single complete script:
- **`db/schema.sql`**
  - Creates `profiles`, `opportunities`, `saved_opportunities`, `applications`, and `ai_insights`
  - Installs the `on_auth_user_created` trigger so a `public.profiles` row is automatically created whenever a user signs up (and backfills any existing `auth.users`)
  - Adds foreign keys, GIN/trigram/B-tree indexes, `updated_at` triggers, and role/status protection triggers
  - Grants schema/table access to `anon` and `authenticated` roles and enables Row Level Security (RLS) on every table
  - Creates private `resumes` bucket (5 MB PDF/DOC/DOCX) and public `avatars` bucket with owner-scoped storage RLS policies
  - Seeds starter opportunities if the table is empty

*(Alternatively, `supabase/migrations/001_initial_schema.sql` and `002_seed_opportunities.sql` provide the same schema split into separate migration files.)*

## 3. Ready for Future AI Features
The schema includes dedicated fields for future AI workflows without requiring destructive migrations:
- `profiles.resume_extracted_text`, `ai_resume_summary`, `ai_resume_feedback` (JSONB)
- `opportunities.ai_keywords`, `ai_experience_level`, `ai_metadata` (JSONB)
- `applications.ai_match_score`, `ai_match_reasons` (JSONB), `ai_resume_tailor_notes`
- `ai_insights` table for historical resume reviews, skill-gap reports, and job recommendations
- Commented `vector(1536)` columns ready for `pgvector` semantic similarity search
