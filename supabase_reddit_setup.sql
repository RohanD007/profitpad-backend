-- Romiia — Reddit connect (for the Agent's "post where your users are" step)
--
-- Lets a founder connect their own Reddit account once (real OAuth — "Login
-- with Reddit", not a pasted token) so the Romiia Agent can submit a post to
-- a community on their behalf. The Agent always DRAFTS the post and the
-- founder approves (or edits) it before anything goes public — see
-- reddit-post Edge Function and AgentSheet's approval UI. Romiia never posts
-- unreviewed content to a real human community.
--
-- duration=permanent is requested at authorize time (see src/lib/reddit.ts)
-- so a refresh_token comes back too — Reddit access tokens expire in ~1
-- hour, and reddit-post refreshes silently using reddit_refresh_token
-- before posting rather than making the founder reconnect every hour.
--
-- No new RLS policy needed: `profiles` already restricts access to
-- `auth.uid() = id` (see supabase_setup.sql) — the same boundary the
-- Hatchable token already relies on.
--
-- Run this once in the Supabase SQL editor, then deploy the edge functions:
--   supabase functions deploy reddit-oauth-callback
--   supabase functions deploy reddit-post
-- And set these Edge Function secrets (from reddit.com/prefs/apps — register
-- a "web app" there first, see reddit-oauth-callback's header comment):
--   supabase secrets set REDDIT_CLIENT_ID=... REDDIT_CLIENT_SECRET=...
-- And in the web app's own build env (not a Supabase secret — this one is
-- PUBLIC, it's a client_id, safe to ship):
--   VITE_REDDIT_CLIENT_ID=...

alter table public.profiles
  add column if not exists reddit_access_token text,
  add column if not exists reddit_refresh_token text,
  add column if not exists reddit_token_expires_at timestamptz,
  add column if not exists reddit_username text;

comment on column public.profiles.reddit_access_token is
  'Short-lived (~1hr) OAuth access token for this founder''s own Reddit account. Used server-side only, by reddit-post, to submit on their behalf. Refreshed automatically via reddit_refresh_token when expired.';
comment on column public.profiles.reddit_refresh_token is
  'Long-lived OAuth refresh token (requested with duration=permanent) — lets reddit-post silently mint a new access token instead of making the founder reconnect every hour.';
comment on column public.profiles.reddit_token_expires_at is
  'When reddit_access_token expires — reddit-post refreshes proactively if this is in the past or missing.';
comment on column public.profiles.reddit_username is
  'This founder''s Reddit username (u/...), fetched once at connect time — shown in Account Settings so they can confirm which account is connected.';
