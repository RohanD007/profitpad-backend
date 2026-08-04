// ============================================================================
//  Romiia — stripe-connect-webhook Edge Function
//
//  Separate from stripe-webhook (which handles Romiia's OWN subscription
//  billing) — this one is configured in the Stripe dashboard as a "Connect"
//  webhook endpoint, which delivers events for EVERY connected account, each
//  signed with its OWN secret (STRIPE_CONNECT_WEBHOOK_SECRET, different from
//  the account-level STRIPE_WEBHOOK_SECRET). Handles exactly two event
//  types, both load-bearing for real money moving through generated apps:
//
//  - account.updated: keeps profiles.stripe_connect_charges_enabled current.
//    A founder can finish OAuth before finishing Stripe's own KYC/business
//    details, so charges_enabled can flip true well after the initial
//    connect — this is what keeps create-app-checkout's readiness check
//    accurate without polling.
//  - checkout.session.completed: writes the one durable, server-verified
//    record that a sale actually happened (app_orders) — never trusted from
//    the generated app's own client-side JS, only from Stripe's signed
//    event.
//
//  Deploy: supabase functions deploy stripe-connect-webhook
//  Then in the Stripe dashboard: Connect → Webhooks → add an endpoint at
//  this function's URL, listening for account.updated and
//  checkout.session.completed, and set its signing secret as
//  STRIPE_CONNECT_WEBHOOK_SECRET.
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@14.21.0?target=deno";

Deno.serve(async (req) => {
  const STRIPE_SECRET_KEY = Deno.env.get("STRIPE_SECRET_KEY");
  const WEBHOOK_SECRET = Deno.env.get("STRIPE_CONNECT_WEBHOOK_SECRET");
  if (!STRIPE_SECRET_KEY || !WEBHOOK_SECRET) {
    return new Response("Stripe Connect not configured", { status: 503 });
  }

  const stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: "2024-06-20" });
  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Missing signature", { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, WEBHOOK_SECRET);
  } catch (err) {
    console.error("stripe-connect-webhook: signature verification failed:", err);
    return new Response("Invalid signature", { status: 400 });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    switch (event.type) {
      case "account.updated": {
        const account = event.data.object as Stripe.Account;
        await admin
          .from("profiles")
          .update({ stripe_connect_charges_enabled: Boolean(account.charges_enabled) })
          .eq("stripe_connect_account_id", account.id);
        break;
      }
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const ideaId = session.metadata?.ideaId;
        if (ideaId && session.payment_status === "paid") {
          await admin.from("app_orders").upsert(
            {
              idea_id: ideaId,
              stripe_session_id: session.id,
              amount_cents: session.amount_total ?? 0,
              currency: session.currency ?? "usd",
              customer_email: session.customer_details?.email ?? null,
            },
            { onConflict: "stripe_session_id" },
          );
        }
        break;
      }
      default:
        // Unhandled event types are acknowledged so Stripe stops retrying.
        break;
    }
  } catch (err) {
    console.error("stripe-connect-webhook handler error:", err);
    return new Response("Handler error", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
