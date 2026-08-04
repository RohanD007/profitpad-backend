-- Romiia — Stripe Connect (real payments for generated apps)
--
-- Lets a founder connect their OWN Stripe account (Standard Connect OAuth)
-- once, then have every generated app's checkout charge real customers and
-- pay out DIRECTLY to that founder's Stripe account — Romiia's platform
-- account never holds the money. Mirrors the Hatchable pattern
-- (supabase_hatchable_setup.sql): one per-founder credential on `profiles`,
-- per-idea state on `ideas`.
--
-- No new RLS policies needed — same boundaries as Hatchable:
--   - `profiles` already restricts access to `auth.uid() = id`.
--   - `ideas` already restricts access to `user_id = auth.uid()`.
--
-- Run this once in the Supabase SQL editor, then deploy the edge functions:
--   supabase functions deploy stripe-connect-oauth-start
--   supabase functions deploy stripe-connect-oauth-callback
--   supabase functions deploy stripe-connect-disconnect
--   supabase functions deploy create-app-checkout
--   supabase functions deploy stripe-connect-webhook
--
-- Also requires, BEFORE any of this works (all outside what Romiia's code
-- can do for you — this is Stripe dashboard configuration on YOUR account):
--   1. Enable Stripe Connect on your Stripe account (dashboard → Connect →
--      Get started → Standard accounts). Stripe reviews platform
--      applications; this can take time.
--   2. Under Connect → Settings → OAuth, note your "client_id" (starts
--      `ca_...`) and add this exact redirect URI:
--      https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/stripe-connect-oauth-callback
--   3. Set these as Supabase Edge Function secrets (same project that
--      already has STRIPE_SECRET_KEY for Romiia's own subscription billing):
--        supabase secrets set STRIPE_CONNECT_CLIENT_ID=ca_...
--        supabase secrets set STRIPE_CONNECT_WEBHOOK_SECRET=whsec_...  (from a
--          SEPARATE webhook endpoint you create in the Stripe dashboard,
--          pointed at stripe-connect-webhook, listening for account.updated)

alter table public.profiles
  add column if not exists stripe_connect_account_id text,
  add column if not exists stripe_connect_charges_enabled boolean not null default false,
  add column if not exists stripe_connect_oauth_state text;

comment on column public.profiles.stripe_connect_account_id is
  'Founder''s own connected Stripe account id (acct_...), obtained via Standard Connect OAuth. Checkout Sessions for this founder''s generated apps are created directly on this account (stripeAccount header) so money lands with THEM, not Romiia''s platform account.';
comment on column public.profiles.stripe_connect_charges_enabled is
  'Cached readiness flag — true once Stripe confirms this connected account can actually accept charges (set by stripe-connect-oauth-callback on connect, kept current by stripe-connect-webhook on account.updated). create-app-checkout refuses to create a Checkout Session while this is false, rather than sending a customer to a broken checkout.';
comment on column public.profiles.stripe_connect_oauth_state is
  'Single-use CSRF nonce for the in-flight Stripe Connect OAuth handshake (set by stripe-connect-oauth-start, checked + cleared by stripe-connect-oauth-callback). Not a secret on its own — the callback also requires it to match the exact user id it was issued to.';

alter table public.ideas
  add column if not exists price_cents integer,
  add column if not exists price_currency text not null default 'usd',
  add column if not exists product_name text;

comment on column public.ideas.price_cents is
  'Server-authoritative price (in cents) this idea''s generated app charges at checkout. Set by the founder in the Build It sheet — NEVER trust a price the generated app''s own client-side JS sends; create-app-checkout always looks this column up by ideaId instead. Null means this idea has no payment flow configured yet (checkout stays disabled).';
comment on column public.ideas.price_currency is
  'ISO currency code for price_cents, e.g. "usd". Defaults to usd.';
comment on column public.ideas.product_name is
  'Short name shown on the real Stripe Checkout page for what''s being purchased (e.g. "PawStop Pro plan"). Falls back to the idea''s title if not set.';

-- Minimal real order record, written server-side by stripe-connect-webhook on
-- a genuine checkout.session.completed event (never by the client — a
-- generated app's own JS never gets to claim a sale happened). Gives the
-- founder real proof a purchase went through even though there's no other
-- backend for their generated app to keep its own order history in.
create table if not exists public.app_orders (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid not null references public.ideas(id) on delete cascade,
  stripe_session_id text not null unique,
  amount_cents integer not null,
  currency text not null,
  customer_email text,
  created_at timestamptz not null default now()
);

alter table public.app_orders enable row level security;

drop policy if exists "Founders read their own app orders" on public.app_orders;
create policy "Founders read their own app orders"
  on public.app_orders for select
  using (idea_id in (select id from public.ideas where user_id = auth.uid()));

-- No insert/update/delete policy for regular users — app_orders is written
-- ONLY by stripe-connect-webhook using the service-role key (bypasses RLS),
-- verified against Stripe's own webhook signature. A founder can read their
-- own rows but never write a fake one.
