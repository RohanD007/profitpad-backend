-- Romiia — Hatchable free-domain integration
--
-- Lets a founder connect their own Hatchable account (hatchable.com) once,
-- then deploy any generated idea's app to a free *.hatchable.site URL
-- directly from Romiia.
--
-- ONE HATCHABLE PROJECT PER IDEA, not per account: the API token is a
-- single per-founder credential (profiles.hatchable_token), but the
-- project/slug/live URL live on each idea's own row in `ideas` — so
-- deploying idea B never overwrites idea A's live site, and every idea can
-- have its own permanent hatchable.site link that shows up wherever that
-- idea does (Build It, History, etc.), on any device signed into the
-- account.
--
-- No new RLS policies needed:
--   - `profiles` already restricts access to `auth.uid() = id` (see
--     supabase_setup.sql) — the right boundary for a personal API token,
--     the same one `founder_profile`/`recovery_email`/`committed_idea_id`
--     already rely on.
--   - `ideas` already restricts access to `user_id = auth.uid()` (the same
--     boundary saveIdea/updateIdea/toggleFavorite already rely on) — the
--     right boundary for per-idea deploy state.
--
-- Run this once in the Supabase SQL editor, then deploy the edge function:
--   supabase functions deploy hatchable-deploy

alter table public.profiles
  add column if not exists hatchable_token text;

comment on column public.profiles.hatchable_token is
  'Founder''s own Hatchable API token (from hatchable.com/console/settings/api-keys). Used server-side only, by the hatchable-deploy edge function, to deploy on the founder''s behalf under their own Hatchable account/quota. Never sent back to any OTHER user (owner-only RLS).';

alter table public.ideas
  add column if not exists hatchable_project_id text,
  add column if not exists hatchable_slug text,
  add column if not exists live_url text;

comment on column public.ideas.hatchable_project_id is
  'This idea''s own Hatchable project. Created once on first deploy of this idea, then reused (write_files + deploy) for every subsequent re-deploy of the SAME idea, so a founder''s 20-create_project/day quota is only spent once per idea, not once per deploy.';
comment on column public.ideas.hatchable_slug is
  'The Hatchable project slug for this idea, e.g. "pawstop-42" — combines with hatchable.site to form the live/preview URL.';
comment on column public.ideas.live_url is
  'Last known live/preview URL Hatchable returned for THIS idea''s deploy. Plain (unencrypted) column — it''s just a public link, not idea content — read back by the client as StoredIdea.liveUrl so Build It can show the live link immediately on reopen.';
