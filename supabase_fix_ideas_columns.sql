-- ============================================================================
-- ProfitPad / Romiia — fixes "Couldn't save this idea"
--
-- Root cause: the website/app client (src/lib/ideaContent.ts) inserts/reads
-- `style_seed`, `is_favorite`, `updated_at`, and `enc` on public.ideas, and
-- reads/writes public.user_keys — but only `enc` + user_keys were ever added
-- (supabase_encryption_setup.sql). `style_seed`/`is_favorite`/`updated_at`
-- were never migrated onto this table, so every INSERT from "Save this idea"
-- fails with a "column not found" error from PostgREST.
--
-- Paste this whole file into the Supabase SQL Editor and Run. Idempotent —
-- safe to run more than once.
-- ============================================================================

alter table public.ideas add column if not exists enc text;
alter table public.ideas add column if not exists style_seed integer;
alter table public.ideas add column if not exists is_favorite boolean not null default false;
alter table public.ideas add column if not exists updated_at timestamptz not null default now();

create table if not exists public.user_keys (
  user_id uuid primary key references auth.users(id) on delete cascade,
  wrapped_key text not null,
  updated_at timestamptz default now()
);

alter table public.user_keys enable row level security;

drop policy if exists "user_keys_select_own" on public.user_keys;
create policy "user_keys_select_own" on public.user_keys
  for select using (auth.uid() = user_id);

drop policy if exists "user_keys_insert_own" on public.user_keys;
create policy "user_keys_insert_own" on public.user_keys
  for insert with check (auth.uid() = user_id);

drop policy if exists "user_keys_update_own" on public.user_keys;
create policy "user_keys_update_own" on public.user_keys
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Make sure ideas has UPDATE RLS (toggleFavorite / updateIdea need it) —
-- re-create idempotently in case it was never applied.
alter table public.ideas enable row level security;

drop policy if exists "ideas_select_own" on public.ideas;
create policy "ideas_select_own" on public.ideas
  for select using (auth.uid() = user_id);

drop policy if exists "ideas_insert_own" on public.ideas;
create policy "ideas_insert_own" on public.ideas
  for insert with check (auth.uid() = user_id);

drop policy if exists "ideas_update_own" on public.ideas;
create policy "ideas_update_own" on public.ideas
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "ideas_delete_own" on public.ideas;
create policy "ideas_delete_own" on public.ideas
  for delete using (auth.uid() = user_id);

notify pgrst, 'reload schema';

-- ============================================================================
-- VERIFY (optional — run separately after the above)
-- ============================================================================
-- select column_name, data_type from information_schema.columns
-- where table_schema = 'public' and table_name = 'ideas' order by ordinal_position;
