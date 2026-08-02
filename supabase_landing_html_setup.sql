-- Romiia — shared canonical generated-app storage
--
-- Each idea's generated multi-view app (Build It's "YOUR FULL APP — RUN IT
-- LIVE") used to live ONLY in that browser's localStorage. That meant the
-- web app and the iOS app, generating independently, could show two
-- different apps for the same idea — and neither platform ever saw an edit
-- made on the other. This column makes Supabase the shared source of truth:
-- whichever platform generates or edits an idea's app FIRST writes here;
-- every other platform reads this instead of generating its own.
--
-- E2E encrypted with the account's DEK, the exact same scheme as
-- `ideas.enc` (see src/lib/encryption.ts) — this column can reconstruct the
-- idea's content just as much as `enc` can, so it gets the same privacy
-- guarantee: nobody but the founder, including Romiia, can read it.
--
-- No new RLS policy needed: `ideas` already restricts access to
-- `user_id = auth.uid()` (see supabase_setup.sql), the same boundary
-- `enc`/`is_favorite`/the Hatchable columns already rely on.

alter table public.ideas
  add column if not exists landing_html text;

comment on column public.ideas.landing_html is
  'This idea''s canonical generated multi-view app, E2E encrypted with the account''s DEK (same scheme as `enc`). Shared across platforms: web/iOS write here after every generate/edit and read it back before generating their own, so both show the exact same app. Presentation data — safe to be empty/stale (falls back to on-device cache or a fresh generation); never treated as a source of truth for the idea''s actual content fields.';
