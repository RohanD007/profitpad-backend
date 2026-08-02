// ============================================================================
//  Romiia — reddit-post Edge Function
//
//  Submits ONE self (text) post to a subreddit, on the FOUNDER'S OWN Reddit
//  account (connected via reddit-oauth-callback — never a shared Romiia
//  account). Called only after the founder has approved the exact
//  title/text in the Agent's draft-review UI — this function has no opinion
//  about content review, it just posts exactly what it's given.
//
//  Access tokens expire in ~1hr; this refreshes silently via the stored
//  refresh_token (requested with duration=permanent at connect time) rather
//  than failing and making the founder reconnect.
//
//  Deploy:  supabase functions deploy reddit-post
//  Run once first: supabase_reddit_setup.sql
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const REDDIT_CLIENT_ID = Deno.env.get("REDDIT_CLIENT_ID") ?? "";
const REDDIT_CLIENT_SECRET = Deno.env.get("REDDIT_CLIENT_SECRET") ?? "";
const REDDIT_USER_AGENT = Deno.env.get("REDDIT_USER_AGENT") ?? "web:romiia-app:v1.0 (by /u/romiia-app)";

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

async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; expiresIn: number }> {
  const basic = btoa(`${REDDIT_CLIENT_ID}:${REDDIT_CLIENT_SECRET}`);
  const res = await fetch("https://www.reddit.com/api/v1/access_token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": REDDIT_USER_AGENT,
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Reddit token refresh failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  if (!data?.access_token) throw new Error("Reddit token refresh returned no access_token.");
  return { accessToken: data.access_token, expiresIn: Number(data.expires_in ?? 3600) };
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
  const userId = userData.user.id;

  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }

  const subreddit: string = String(payload?.subreddit ?? "").replace(/^\/?r\//i, "").trim();
  const title: string = String(payload?.title ?? "").trim();
  const text: string = String(payload?.text ?? "").trim();
  if (!subreddit || !title || !text) return json({ error: "missing_fields" }, 400);
  if (!REDDIT_CLIENT_ID || !REDDIT_CLIENT_SECRET) {
    return json({ error: "reddit_not_configured", message: "Reddit isn't set up on the server yet." }, 500);
  }

  const { data: profile, error: profileErr } = await supa
    .from("profiles")
    .select("reddit_access_token, reddit_refresh_token, reddit_token_expires_at")
    .eq("id", userId)
    .single();

  if (profileErr || !profile) return json({ error: "profile_not_found" }, 404);
  let accessToken: string | null = profile.reddit_access_token;
  const refreshToken: string | null = profile.reddit_refresh_token;
  const expiresAt = profile.reddit_token_expires_at ? new Date(profile.reddit_token_expires_at).getTime() : 0;

  if (!accessToken && !refreshToken) {
    return json({
      error: "not_connected",
      message: "Connect your Reddit account in Account Settings first.",
    }, 400);
  }

  try {
    // Refresh proactively (30s of slack) rather than waiting for a 401 from
    // Reddit itself — one fewer round trip in the common case.
    if (!accessToken || Date.now() > expiresAt - 30_000) {
      if (!refreshToken) return json({ error: "not_connected", message: "Reconnect your Reddit account — your session expired." }, 400);
      const refreshed = await refreshAccessToken(refreshToken);
      accessToken = refreshed.accessToken;
      await supa.from("profiles").update({
        reddit_access_token: accessToken,
        reddit_token_expires_at: new Date(Date.now() + refreshed.expiresIn * 1000).toISOString(),
      }).eq("id", userId);
    }

    const submitRes = await fetch("https://oauth.reddit.com/api/submit", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": REDDIT_USER_AGENT,
      },
      body: new URLSearchParams({
        api_type: "json",
        sr: subreddit,
        kind: "self",
        title,
        text,
        resubmit: "true",
      }),
    });

    if (!submitRes.ok) {
      const body = await submitRes.text().catch(() => "");
      throw new Error(`Reddit returned ${submitRes.status}: ${body.slice(0, 400)}`);
    }

    const result = await submitRes.json();
    const errors: any[] = result?.json?.errors ?? [];
    if (errors.length > 0) {
      const first = errors[0];
      const message = Array.isArray(first) ? (first[1] ?? first[0] ?? "Reddit rejected the post.") : String(first);
      throw new Error(String(message));
    }

    const url: string | null = result?.json?.data?.url ?? null;
    return json({ url });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return json({ error: "reddit_error", message }, 502);
  }
});
