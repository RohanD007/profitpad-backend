-- ============================================================================
-- Romiia — cross-device sync for "you're building X" + Build Journey progress
--
-- Until now, which idea you've committed to and your milestone proofs lived
-- only in this browser's localStorage — signing in on a new device showed an
-- empty Home instead of picking up where you left off, even though the idea
-- content itself already synced through the encrypted `ideas` table.
--
-- This adds two plain (unencrypted — same as founder_profile) columns to
-- profiles so that state now follows the account like everything else. Not
-- sensitive enough to need the idea-content encryption scheme: just an idea
-- id and a small JSON blob of milestone proof text/links/numbers.
--
-- Paste into the Supabase SQL Editor and Run. Idempotent — safe to re-run.
-- No new RLS policies needed: profiles already has
-- "Users can view/update their own profile" scoped to auth.uid() = id,
-- which automatically covers these new columns too.
-- ============================================================================

alter table public.profiles add column if not exists committed_idea_id uuid references public.ideas(id) on delete set null;
alter table public.profiles add column if not exists build_journey text;

notify pgrst, 'reload schema';
