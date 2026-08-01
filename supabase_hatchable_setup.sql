-- Romiia — Hatchable free-domain integration
--
-- Lets a founder connect their own Hatchable account (hatchable.com) once,
-- then deploy any generated idea's app to a free *.hatchable.site URL
-- directly from Romiia. One Hatchable project per Romiia account (reused /
-- redeployed on each subsequent deploy) rather than one project per idea, so
-- a founder never burns their personal 20-projects/day Hatchable quota just
-- from trying a few ideas.
--
-- No new RLS policies needed: `profiles` already restricts access to
-- `auth.uid() = id` (see supabase_setup.sql), which is exactly the right
-- trust boundary for a personal API token — the same boundary
-- `founder_profile`, `recovery_email` and `committed_idea_id` already rely on.
--
-- Run this once in the Supabase SQL editor, then deploy the edge function:
--   supabase functions deploy hatchable-deploy

alter table public.profiles
  add column if not exists hatchable_token text,
  add column if not exists hatchable_project_id text,
  add column if not exists hatchable_slug text,
  add column if not exists hatchable_url text;

comment on column public.profiles.hatchable_token is
  'Founder''s own Hatchable API token (from hatchable.com/console/settings/api-keys). Used server-side only, by the hatchable-deploy edge function, to deploy on the founder''s behalf under their own Hatchable account/quota. Never sent back to any OTHER user (owner-only RLS).';
comment on column public.profiles.hatchable_project_id is
  'The single Hatchable project this Romiia account deploys to. Created once on first deploy, then reused (write_files + deploy) for every subsequent deploy so quota (20 create_project/day) is never burned by normal use.';
comment on column public.profiles.hatchable_slug is
  'The Hatchable project slug, e.g. "founder-name-42" — combines with hatchable.site to form the live/preview URL.';
comment on column public.profiles.hatchable_url is
  'Last known live/preview URL returned by Hatchable for this account''s project.';
