import { supabase } from "./supabaseClient";

const FUNCTIONS_BASE = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1";

export interface StripeConnectStatus {
  connected: boolean;
  chargesEnabled: boolean;
}

/** Whether this account has a Stripe account connected, and whether it's
 *  actually ready to accept real charges yet (a founder can finish OAuth
 *  before finishing Stripe's own business/KYC details — chargesEnabled
 *  tracks that separately, kept current by the stripe-connect-webhook Edge
 *  Function). Mirrors hatchableStatus()'s shape. */
export async function stripeConnectStatus(userId: string): Promise<StripeConnectStatus> {
  const { data, error } = await supabase
    .from("profiles")
    .select("stripe_connect_account_id, stripe_connect_charges_enabled")
    .eq("id", userId)
    .maybeSingle<{ stripe_connect_account_id: string | null; stripe_connect_charges_enabled: boolean }>();
  if (error || !data) return { connected: false, chargesEnabled: false };
  return { connected: Boolean(data.stripe_connect_account_id), chargesEnabled: Boolean(data.stripe_connect_charges_enabled) };
}

/** Starts the Stripe Connect OAuth handshake — calls stripe-connect-oauth-start
 *  for the authorize URL, then navigates the CURRENT tab there (not a popup —
 *  Stripe's own onboarding flow expects a full top-level navigation, and this
 *  keeps the redirect-back-to-Account-Settings step simple). The founder ends
 *  up back on /app/account with ?stripe_connect=success|error afterward. */
export async function startStripeConnectOnboarding(): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(`${FUNCTIONS_BASE}/stripe-connect-oauth-start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body?.url) {
    throw new Error(body?.error === "Stripe Connect isn't configured yet." ? body.error : "Couldn't start Stripe connect — try again.");
  }
  window.location.href = body.url;
}

/** Disconnects this account's Stripe Connect link (identified server-side by
 *  the caller's own JWT, so no userId param is needed — unlike Hatchable's
 *  disconnect, which writes a plain column directly from the client).
 *  Doesn't touch anything already sold — past orders stay recorded; this
 *  just stops any FUTURE checkout from being created against the account. */
export async function disconnectStripe(): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(`${FUNCTIONS_BASE}/stripe-connect-disconnect`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error || "Couldn't disconnect — try again.");
  }
}
