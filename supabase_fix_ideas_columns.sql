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

-- The live table's `id` column had no default (client never sends an id on
-- insert, so this was throwing "null value in column id violates not-null
-- constraint" on every save). Give it one.
alter table public.ideas alter column id set default gen_random_uuid();
alter table public.ideas alter column created_at set default now();

-- This table started life with an OLDER schema (plaintext problem/advantage/
-- title/marketing_hook/monetization/action_steps/platforms/description, all
-- NOT NULL, no defaults — see the very first migration). The current client
-- only ever sends user_id/style_seed/is_favorite/enc, so if any of those old
-- NOT NULL columns are still on the live table, the insert will keep failing
-- one column at a time. Relax every one of them so old rows aren't touched
-- but new encrypted-only rows can insert cleanly.
do $$
declare
  col text;
begin
  foreach col in array array[
    'problem', 'advantage', 'title', 'marketing_hook',
    'monetization', 'action_steps', 'platforms', 'description'
  ]
  loop
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'ideas' and column_name = col
    ) then
      execute format('alter table public.ideas alter column %I drop not null', col);
    end if;
  end loop;
end $$;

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
