// ============================================================================
//  Romiia — capture-lead Edge Function
//
//  Public, unauthenticated endpoint: the email-capture element every
//  generated app now ships with (see the EMAIL CAPTURE requirement in
//  src/lib/landingPage.ts's systemPrompt) posts here directly from wherever
//  that app ends up live — Hatchable, published Supabase Storage, wherever —
//  with no Romiia session at all, because the person submitting isn't a
//  Romiia founder, they're a VISITOR on the founder's own site.
//
//  Uses the anon key + RLS (see supabase_leads_setup.sql's "anyone can
//  capture a lead" insert policy) rather than a service-role key — least
//  privilege: this function can only do exactly what a random visitor's own
//  browser could already do by calling Supabase directly with the anon key.
//
//  Deploy:  supabase functions deploy capture-lead
//  Run once first: supabase_leads_setup.sql
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Deliberately simple format check, not full RFC 5322 — this is a lead
// capture form, not a verification system; good enough to reject obvious
// junk without rejecting real addresses.
function looksLikeEmail(v: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const ideaId: string = String(payload?.ideaId ?? "").trim();
  const email: string = String(payload?.email ?? "").trim();

  if (!ideaId) return json({ error: "missing_idea_id" }, 400);
  if (!looksLikeEmail(email)) return json({ error: "invalid_email" }, 400);

  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });

  // A bad/deleted ideaId fails the leads.idea_id foreign key — treated as a
  // quiet success from the visitor's point of view (no reason to expose
  // internal state to a public, unauthenticated caller) but logged for us.
  const { error } = await supa.from("leads").insert({ idea_id: ideaId, email });
  if (error) {
    console.error("[capture-lead] insert failed:", error.message);
    return json({ ok: false }, 200);
  }

  return json({ ok: true });
});
