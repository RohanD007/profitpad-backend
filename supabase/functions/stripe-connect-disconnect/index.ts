// ============================================================================
//  Romiia — stripe-connect-disconnect Edge Function
//
//  Revokes Romiia's access to the founder's connected Stripe account
//  (best-effort — via Stripe's own deauthorize endpoint) and clears the
//  saved account id/readiness flag on their profile. Doesn't touch anything
//  already sold — past orders in app_orders stay exactly as they are; this
//  just stops any FUTURE checkout from being created against this account.
//
//  Deploy: supabase functions deploy stripe-connect-disconnect
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);

  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await supa.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const userId = userData.user.id;

  const { data: profile } = await supa
    .from("profiles")
    .select("stripe_connect_account_id")
    .eq("id", userId)
    .maybeSingle<{ stripe_connect_account_id: string | null }>();

  const CLIENT_ID = Deno.env.get("STRIPE_CONNECT_CLIENT_ID");
  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  if (profile?.stripe_connect_account_id && CLIENT_ID && STRIPE_SECRET_KEY) {
    try {
      // Per Stripe's Connect OAuth reference: authenticate with the secret
      // key as HTTP Basic Auth, same as the token exchange in
      // stripe-connect-oauth-callback.
      await fetch("https://connect.stripe.com/oauth/deauthorize", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${btoa(`${STRIPE_SECRET_KEY}:`)}`,
        },
        body: new URLSearchParams({
          client_id: CLIENT_ID,
          stripe_user_id: profile.stripe_connect_account_id,
        }),
      });
    } catch (err) {
      // Non-fatal — still clear our own side below so Romiia stops trying to
      // use this account either way; Stripe-side revocation is best-effort.
      console.error("stripe-connect-disconnect: deauthorize call failed:", err);
    }
  }

  const { error: updateErr } = await supa
    .from("profiles")
    .update({ stripe_connect_account_id: null, stripe_connect_charges_enabled: false })
    .eq("id", userId);
  if (updateErr) return json({ error: "Couldn't disconnect — try again." }, 500);

  return json({ ok: true });
});
