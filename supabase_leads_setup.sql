-- Romiia — landing-page lead capture
--
-- Every generated app now ships with a real, working email-capture element
-- (see the EMAIL CAPTURE requirement in src/lib/landingPage.ts's systemPrompt)
-- that posts to the public capture-lead Edge Function. This table is where
-- those emails land, and what the Romiia Agent's welcome-email step (see
-- send-welcome-emails Edge Function) reads from.
--
-- Insert is intentionally open to anyone, signed in or not — the whole point
-- is that a stranger visiting the founder's PUBLISHED site (no Romiia
-- account, no session) can submit their email. They can never read anything
-- back. Only the idea's owner can ever see or update the captured leads.
--
-- Run this once in the Supabase SQL editor, then deploy the edge functions:
--   supabase functions deploy capture-lead
--   supabase functions deploy send-welcome-emails

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  welcomed_at timestamptz
);

alter table public.leads enable row level security;

drop policy if exists "anyone can capture a lead" on public.leads;
create policy "anyone can capture a lead"
  on public.leads
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "owner can read their leads" on public.leads;
create policy "owner can read their leads"
  on public.leads
  for select
  to authenticated
  using (exists (select 1 from public.ideas i where i.id = leads.idea_id and i.user_id = auth.uid()));

drop policy if exists "owner can update their leads" on public.leads;
create policy "owner can update their leads"
  on public.leads
  for update
  to authenticated
  using (exists (select 1 from public.ideas i where i.id = leads.idea_id and i.user_id = auth.uid()));

create index if not exists leads_idea_id_idx on public.leads(idea_id);
create index if not exists leads_uncontacted_idx on public.leads(idea_id) where welcomed_at is null;

comment on table public.leads is
  'Emails captured by a generated app''s email-capture element (public.leads.idea_id -> public.ideas). Insert is open to anyone (unauthenticated visitors on the published site); read/update is owner-only via RLS.';
comment on column public.leads.welcomed_at is
  'Set once the Romiia Agent has sent this lead a welcome email (see send-welcome-emails Edge Function) — null means still owed one.';
