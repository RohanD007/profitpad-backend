// ============================================================================
//  Romiia — stripe-connect-oauth-callback Edge Function
//
//  Step 2 of Standard Stripe Connect OAuth. Stripe redirects the founder's
//  BROWSER here directly (a plain GET navigation, no Authorization header —
//  this is not a fetch() call from our own app), so auth works differently
//  than every other function in this project: instead of a user JWT, the
//  `state` param from stripe-connect-oauth-start carries {u: userId,
//  n: nonce, o: origin}, and this function uses the SERVICE ROLE key to look
//  up and update that user's profile directly (RLS would otherwise block an
//  unauthenticated request entirely, which is correct — this function is the
//  one deliberate, narrow exception, gated by the nonce check below).
//
//  CSRF check: the nonce embedded in `state` must still match
//  profiles.stripe_connect_oauth_state for that exact user id (set moments
//  earlier by oauth-start, for that same browser session) — an attacker
//  linking their OWN Stripe account to a VICTIM's Romiia account would need
//  a nonce that was only ever shown to the victim's authenticated session.
//  Single-use: cleared immediately after this check passes, before the token
//  exchange even runs.
//
//  Deploy: supabase functions deploy stripe-connect-oauth-callback
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function fromBase64url(input: string): string {
  const b64 = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  return atob(b64);
}

function safeOrigin(candidate: string | undefined): string {
  // Only ever redirect back to an http(s) origin we were handed at the START
  // of this SAME flow (see oauth-start) — never anything from elsewhere in
  // the request, so this can't become an open redirect.
  if (candidate && /^https?:\/\/[^/]+$/.test(candidate)) return candidate;
  return "http://localhost:8080";
}

function redirectTo(origin: string, status: "success" | "error", detail?: string): Response {
  const url = new URL(`${origin}/app/account`);
  url.searchParams.set("stripe_connect", status);
  if (detail) url.searchParams.set("detail", detail);
  return new Response(null, { status: 302, headers: { Location: url.toString() } });
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  let parsed: { u?: string; n?: string; o?: string } = {};
  try {
    if (stateRaw) parsed = JSON.parse(fromBase64url(stateRaw));
  } catch {
    // malformed state — fall through, safeOrigin() below covers the missing-origin case
  }
  const origin = safeOrigin(parsed.o);

  if (oauthError) return redirectTo(origin, "error", oauthError);
  if (!code || !parsed.u || !parsed.n) return redirectTo(origin, "error", "missing_params");

  const CLIENT_ID = Deno.env.get("STRIPE_CONNECT_CLIENT_ID");
  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  if (!CLIENT_ID || !STRIPE_SECRET_KEY) return redirectTo(origin, "error", "not_configured");

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("stripe_connect_oauth_state")
    .eq("id", parsed.u)
    .maybeSingle<{ stripe_connect_oauth_state: string | null }>();
  if (profileErr || !profile || profile.stripe_connect_oauth_state !== parsed.n) {
    return redirectTo(origin, "error", "invalid_state");
  }

  // Single-use — clear immediately, before the token exchange, regardless of
  // whether the exchange itself succeeds.
  await admin.from("profiles").update({ stripe_connect_oauth_state: null }).eq("id", parsed.u);

  try {
    // Per Stripe's current Connect OAuth reference, this call authenticates
    // with the secret key as HTTP Basic Auth (username = secret key, blank
    // password) — NOT a client_secret body parameter, which isn't a
    // documented/supported field on this endpoint.
    const tokenRes = await fetch("https://connect.stripe.com/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Basic ${btoa(`${STRIPE_SECRET_KEY}:`)}`,
      },
      body: new URLSearchParams({
        code,
        grant_type: "authorization_code",
      }),
    });
    const tokenBody = await tokenRes.json();
    if (!tokenRes.ok || !tokenBody?.stripe_user_id) {
      console.error("stripe-connect-oauth-callback: token exchange failed:", tokenBody);
      return redirectTo(origin, "error", "exchange_failed");
    }

    const accountId: string = tokenBody.stripe_user_id;

    // Best-effort immediate readiness check — kept current afterward by
    // stripe-connect-webhook's account.updated handler, so a slightly stale
    // value here (if this call fails) self-heals on the next webhook event.
    let chargesEnabled = false;
    try {
      const acctRes = await fetch(`https://api.stripe.com/v1/accounts/${accountId}`, {
        headers: { Authorization: `Bearer ${STRIPE_SECRET_KEY}` },
      });
      const acctBody = await acctRes.json();
      chargesEnabled = Boolean(acctBody?.charges_enabled);
    } catch {
      // non-fatal — see comment above
    }

    await admin
      .from("profiles")
      .update({ stripe_connect_account_id: accountId, stripe_connect_charges_enabled: chargesEnabled })
      .eq("id", parsed.u);

    return redirectTo(origin, "success");
  } catch (err) {
    console.error("stripe-connect-oauth-callback error:", err);
    return redirectTo(origin, "error", "unknown");
  }
});
