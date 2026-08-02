// ============================================================================
//  Romiia — send-welcome-emails Edge Function
//
//  Called by the Romiia Agent after a deploy: sends a short welcome email,
//  on the founder's behalf, to anyone who submitted their email through the
//  generated app's email-capture element (see capture-lead + the EMAIL
//  CAPTURE requirement in src/lib/landingPage.ts) since the last run.
//
//  Uses Resend (resend.com) — simple API, generous free tier, good fit for
//  low-volume transactional email like this. Requires the account running
//  Romiia to sign up, verify a sending domain (Resend walks through the
//  DNS records — without this, mail either won't send or lands in spam),
//  and set two Edge Function secrets:
//    supabase secrets set RESEND_API_KEY=... RESEND_FROM="Romiia <hello@yourdomain>"
//
//  RLS already scopes `leads` reads to the idea's owner (see
//  supabase_leads_setup.sql), and the forwarded-JWT client below is the
//  founder's own session — so this can only ever touch leads for ideas THAT
//  founder actually owns.
//
//  Deploy:  supabase functions deploy send-welcome-emails
//  Run once first: supabase_leads_setup.sql
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_FROM = Deno.env.get("RESEND_FROM") ?? "";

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

// One run touches at most this many leads — plenty for the Agent's normal
// cadence (called after every deploy), and keeps a single invocation fast.
const MAX_PER_RUN = 50;

function welcomeHTML(ideaTitle: string): string {
  const safeTitle = ideaTitle.replace(/[<>&]/g, "");
  return `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1a1a">
<p>Hey,</p>
<p>Thanks for checking out <strong>${safeTitle}</strong> — really appreciate you leaving your email.</p>
<p>I'll keep you posted as it comes together. If you have thoughts on what you'd want from it, just reply to this email — I read every one.</p>
</div>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);

  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${jwt}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userErr } = await supa.auth.getUser(jwt);
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const ideaId: string = String(payload?.ideaId ?? "").trim();
  const ideaTitle: string = String(payload?.ideaTitle ?? "this idea").trim();
  if (!ideaId) return json({ error: "missing_idea_id" }, 400);

  if (!RESEND_API_KEY || !RESEND_FROM) {
    return json({ error: "email_not_configured", message: "Email sending isn't set up on the server yet." }, 500);
  }

  const { data: leads, error: leadsErr } = await supa
    .from("leads")
    .select("id, email")
    .eq("idea_id", ideaId)
    .is("welcomed_at", null)
    .limit(MAX_PER_RUN);

  if (leadsErr) return json({ error: "leads_lookup_failed", message: leadsErr.message }, 500);
  if (!leads || leads.length === 0) return json({ sent: 0, failed: 0 });

  let sent = 0;
  let failed = 0;

  for (const lead of leads) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: lead.email,
          subject: `Thanks for checking out ${ideaTitle}`,
          html: welcomeHTML(ideaTitle),
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error(`[send-welcome-emails] Resend rejected ${lead.email}:`, res.status, body.slice(0, 200));
        failed++;
        continue;
      }
      await supa.from("leads").update({ welcomed_at: new Date().toISOString() }).eq("id", lead.id);
      sent++;
    } catch (e) {
      console.error(`[send-welcome-emails] failed for ${lead.email}:`, e instanceof Error ? e.message : e);
      failed++;
    }
  }

  return json({ sent, failed });
});
