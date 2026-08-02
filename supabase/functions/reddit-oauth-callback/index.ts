// ============================================================================
//  Romiia — reddit-oauth-callback Edge Function
//
//  The redirect target Reddit sends the founder's own browser back to after
//  they approve "Connect Reddit" on reddit.com. Exchanges the one-time code
//  for a real access/refresh token pair and stores it on THEIR profile row —
//  never a Romiia-wide shared account, always the founder's own.
//
//  SETUP REQUIRED before this works (one-time, done by whoever runs Romiia):
//  1. Go to https://www.reddit.com/prefs/apps -> "create another app...".
//  2. Type: "web app". Redirect URI: this function's own URL exactly —
//       https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/reddit-oauth-callback
//  3. Copy the client id (under the app name) and the "secret" field.
//  4. supabase secrets set REDDIT_CLIENT_ID=... REDDIT_CLIENT_SECRET=...
//  5. Put the SAME client id in the web app's build env as VITE_REDDIT_CLIENT_ID
//     (this one is public/safe to ship — it's a client_id, not a secret).
//  6. Reddit requires a descriptive User-Agent on every API call or it'll
//     rate-limit hard — REDDIT_USER_AGENT below defaults to something
//     reasonable but Reddit's own guidance is
//     "<platform>:<app id>:<version> (by /u/<your reddit username>)" — worth
//     setting a real one via `supabase secrets set REDDIT_USER_AGENT=...`.
//
//  Identity handling: Reddit's redirect carries no Romiia session at all, so
//  the `state` param IS the identity check — src/lib/reddit.ts encodes the
//  founder's own current (already-authenticated) Supabase access token into
//  state before sending them to Reddit. This function verifies that token
//  the same forwarded-JWT way every other Edge Function does, so the only
//  way to end up with tokens attached to a given account is to already be
//  signed into Romiia as that account when starting the connect flow — not
//  just "know their user id."
//
//  Deploy:  supabase functions deploy reddit-oauth-callback
//  Run once first: supabase_reddit_setup.sql
// ============================================================================
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const REDDIT_CLIENT_ID = Deno.env.get("REDDIT_CLIENT_ID") ?? "";
const REDDIT_CLIENT_SECRET = Deno.env.get("REDDIT_CLIENT_SECRET") ?? "";
const REDDIT_USER_AGENT = Deno.env.get("REDDIT_USER_AGENT") ?? "web:romiia-app:v1.0 (by /u/romiia-app)";
const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/reddit-oauth-callback`;

function redirectTo(origin: string, status: "connected" | "error", message?: string): Response {
  const url = new URL(`${origin.replace(/\/$/, "")}/app/account`);
  url.searchParams.set("reddit", status);
  if (message) url.searchParams.set("reddit_message", message);
  return new Response(null, { status: 302, headers: { Location: url.toString() } });
}

interface State {
  jwt: string;
  origin: string;
}

function decodeState(raw: string | null): State | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(atob(raw));
    if (typeof parsed?.jwt === "string" && typeof parsed?.origin === "string") return parsed;
    return null;
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const errorParam = url.searchParams.get("error");
  const state = decodeState(url.searchParams.get("state"));

  // Fallback origin for error cases where state itself failed to decode —
  // best-effort, points at nothing in particular, just avoids a raw crash
  // page for the founder if something upstream is misconfigured.
  const fallbackOrigin = state?.origin ?? "https://romiia.app";

  if (errorParam) return redirectTo(fallbackOrigin, "error", errorParam);
  if (!code || !state) return redirectTo(fallbackOrigin, "error", "missing_code_or_state");
  if (!REDDIT_CLIENT_ID || !REDDIT_CLIENT_SECRET) {
    return redirectTo(state.origin, "error", "reddit_not_configured");
  }

  // Verify the founder is who state claims — see header comment.
  const supa = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${state.jwt}` } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userErr } = await supa.auth.getUser(state.jwt);
  if (userErr || !userData?.user) return redirectTo(state.origin, "error", "unauthorized");
  const userId = userData.user.id;

  try {
    const basic = btoa(`${REDDIT_CLIENT_ID}:${REDDIT_CLIENT_SECRET}`);
    const tokenRes = await fetch("https://www.reddit.com/api/v1/access_token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": REDDIT_USER_AGENT,
      },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT_URI }),
    });
    if (!tokenRes.ok) {
      const text = await tokenRes.text().catch(() => "");
      console.error("[reddit-oauth-callback] token exchange failed:", tokenRes.status, text.slice(0, 300));
      return redirectTo(state.origin, "error", "token_exchange_failed");
    }
    const token = await tokenRes.json();
    const accessToken: string | undefined = token?.access_token;
    const refreshToken: string | undefined = token?.refresh_token;
    const expiresIn: number = Number(token?.expires_in ?? 3600);
    if (!accessToken) return redirectTo(state.origin, "error", "no_access_token");

    let username: string | null = null;
    try {
      const meRes = await fetch("https://oauth.reddit.com/api/v1/me", {
        headers: { Authorization: `Bearer ${accessToken}`, "User-Agent": REDDIT_USER_AGENT },
      });
      if (meRes.ok) {
        const me = await meRes.json();
        username = typeof me?.name === "string" ? me.name : null;
      }
    } catch {
      // Non-fatal — the connection still works without a display name.
    }

    const expiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();
    const { error: updateErr } = await supa
      .from("profiles")
      .update({
        reddit_access_token: accessToken,
        reddit_refresh_token: refreshToken ?? null,
        reddit_token_expires_at: expiresAt,
        reddit_username: username,
      })
      .eq("id", userId);
    if (updateErr) {
      console.error("[reddit-oauth-callback] profile update failed:", updateErr.message);
      return redirectTo(state.origin, "error", "save_failed");
    }

    return redirectTo(state.origin, "connected");
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[reddit-oauth-callback] unexpected error:", message);
    return redirectTo(state.origin, "error", "unexpected");
  }
});
