// ============================================================================
//  Romiia — create-app-checkout Edge Function
//
//  Called by a GENERATED APP's own client-side JS (a visitor clicking "Pay"
//  in someone else's business idea, not a signed-in Romiia founder) — this
//  is a PUBLIC, unauthenticated endpoint by necessity, called from any
//  origin a generated app happens to be running on (an iframe preview, a
//  Hatchable subdomain, a Supabase Storage publish URL — see
//  landingPage.ts's REAL CHECKOUT pattern for exactly what the generated
//  app sends).
//
//  SECURITY — the one rule this whole function exists to enforce: the price
//  charged is NEVER taken from the request. A generated app's client-side
//  JS is fully visible/editable by anyone viewing the page, so trusting a
//  client-supplied amount would let any visitor pay $0.01 for anything.
//  Instead this looks up ideas.price_cents / price_currency / product_name
//  by ideaId — set server-side by the founder in Build It — and that's the
//  ONLY source of truth for what gets charged.
//
//  Money routing: creates the Checkout Session directly ON the founder's own
//  connected Stripe account (the `stripeAccount` option below — a "direct
//  charge") using ideas.user_id -> profiles.stripe_connect_account_id, so
//  funds land with the founder, never sit in Romiia's own Stripe balance.
//  Romiia takes no platform fee here (no application_fee_amount) — see the
//  comment at the Checkout Session call for how to add one later.
//
//  Deploy: supabase functions deploy create-app-checkout
//  Requires supabase_stripe_connect_setup.sql run first (adds price_cents/
//  price_currency/product_name to ideas, stripe_connect_* to profiles).
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// Only ever used as a Stripe Checkout success_url/cancel_url — validated to
// be a well-formed http(s) URL so a malformed value can't produce a broken
// Checkout Session creation call. Cannot meaningfully restrict WHICH origin
// (see file header — generated apps can run from any host), so this is a
// format check, not an allowlist; that's an accepted, documented limit of
// the single-self-contained-HTML-file architecture, not an oversight.
function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  if (!STRIPE_SECRET_KEY) return json({ error: "not_configured", message: "Payments aren't set up yet." }, 503);

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const ideaId = String(payload?.ideaId ?? "");
  const successUrl = payload?.successUrl;
  const cancelUrl = payload?.cancelUrl;
  if (!ideaId) return json({ error: "missing_idea_id" }, 400);
  if (!isHttpUrl(successUrl) || !isHttpUrl(cancelUrl)) return json({ error: "invalid_redirect_url" }, 400);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: idea, error: ideaErr } = await admin
    .from("ideas")
    .select("id, user_id, title, price_cents, price_currency, product_name")
    .eq("id", ideaId)
    .maybeSingle<{ id: string; user_id: string; title: string; price_cents: number | null; price_currency: string; product_name: string | null }>();
  if (ideaErr || !idea) return json({ error: "idea_not_found" }, 404);
  if (!idea.price_cents || idea.price_cents <= 0) {
    return json({ error: "not_for_sale", message: "This app doesn't have a price set yet." }, 400);
  }

  const { data: profile, error: profileErr } = await admin
    .from("profiles")
    .select("stripe_connect_account_id, stripe_connect_charges_enabled")
    .eq("id", idea.user_id)
    .maybeSingle<{ stripe_connect_account_id: string | null; stripe_connect_charges_enabled: boolean }>();
  if (profileErr || !profile?.stripe_connect_account_id) {
    return json({ error: "payments_not_ready", message: "This founder hasn't connected Stripe yet." }, 400);
  }
  if (!profile.stripe_connect_charges_enabled) {
    return json({ error: "payments_not_ready", message: "This founder's Stripe account isn't fully set up yet." }, 400);
  }

  const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });

  try {
    // Direct charge on the connected account — created WITH the
    // {stripeAccount} option, so Stripe treats this as the connected
    // account's own Checkout Session: funds settle straight to THEM.
    // To take an optional platform fee later, add
    // payment_intent_data: { application_fee_amount: <cents> } here (only
    // works once the connected account has granted that — Standard
    // accounts don't by default, so this is left out for now rather than
    // silently failing every checkout).
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: idea.price_currency || "usd",
              unit_amount: idea.price_cents,
              product_data: { name: idea.product_name || idea.title || "Purchase" },
            },
            quantity: 1,
          },
        ],
        success_url: successUrl as string,
        cancel_url: cancelUrl as string,
        metadata: { ideaId },
      },
      { stripeAccount: profile.stripe_connect_account_id },
    );

    return json({ url: session.url });
  } catch (err) {
    console.error("create-app-checkout: Stripe error:", err);
    const msg = err instanceof Error ? err.message : "Checkout failed";
    return json({ error: "stripe_error", message: msg }, 500);
  }
});
