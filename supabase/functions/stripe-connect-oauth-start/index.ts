// ============================================================================
//  Romiia — stripe-connect-oauth-start Edge Function
//
//  Step 1 of Standard Stripe Connect OAuth: the signed-in founder calls this
//  (from Account Settings' "Connect Stripe" button) to get the
//  connect.stripe.com authorize URL to send their browser to. Mirrors
//  hatchable-deploy's auth pattern (verify the caller's own JWT, act only on
//  their own profile row).
//
//  CSRF protection: generates a random single-use nonce, stores it on
//  profiles.stripe_connect_oauth_state, and embeds {u: userId, n: nonce,
//  o: origin} (base64url JSON) as the OAuth `state` param. The callback
//  function only accepts a state whose nonce still matches what's stored for
//  that exact user id — an attacker can't forge a valid state without first
//  having seen one issued to a real, already-authenticated session.
//
//  `o` (origin) is captured here from the request's Origin header because
//  the CALLBACK is a plain browser redirect from Stripe with no Origin
//  header of its own — this is the only point in the flow that reliably
//  knows where to send the founder's browser back to afterward.
//
//  Requires STRIPE_CONNECT_CLIENT_ID (Stripe dashboard → Connect → Settings
//  → OAuth, starts "ca_...") as a secret — see supabase_stripe_connect_setup.sql
//  for the full one-time setup checklist.
//
//  Deploy: supabase functions deploy stripe-connect-oauth-start
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const CALLBACK_URL = `${SUPABASE_URL}/functions/v1/stripe-connect-oauth-callback`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function base64url(input: string): string {
  return btoa(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const CLIENT_ID = Deno.env.get("STRIPE_CONNECT_CLIENT_ID");
  if (!CLIENT_ID) return json({ error: "Stripe Connect isn't configured yet." }, 503);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);

  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await supa.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const userId = userData.user.id;

  const nonce = crypto.randomUUID();
  const { error: updateErr } = await supa
    .from("profiles")
    .update({ stripe_connect_oauth_state: nonce })
    .eq("id", userId);
  if (updateErr) return json({ error: "Couldn't start Stripe connect — try again." }, 500);

  const origin = req.headers.get("origin") || "http://localhost:8080";
  const state = base64url(JSON.stringify({ u: userId, n: nonce, o: origin }));

  const authorizeUrl = new URL("https://connect.stripe.com/oauth/authorize");
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", CLIENT_ID);
  authorizeUrl.searchParams.set("scope", "read_write");
  authorizeUrl.searchParams.set("redirect_uri", CALLBACK_URL);
  authorizeUrl.searchParams.set("state", state);

  return json({ url: authorizeUrl.toString() });
});
