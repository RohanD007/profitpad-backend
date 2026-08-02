import { supabase } from "./supabaseClient";

const REDDIT_CLIENT_ID: string = import.meta.env.VITE_REDDIT_CLIENT_ID ?? "";
const REDDIT_AUTHORIZE_URL = "https://www.reddit.com/api/v1/authorize";
const REDDIT_OAUTH_CALLBACK = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/reddit-oauth-callback";
const REDDIT_POST_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/reddit-post";

export class RedditNotConfiguredError extends Error {
  constructor() {
    super("Reddit isn't set up yet — VITE_REDDIT_CLIENT_ID is missing from the build.");
  }
}

export class RedditNotConnectedError extends Error {
  constructor() {
    super("Connect your Reddit account in Account Settings first.");
  }
}

/** Sends the founder's browser to Reddit's own consent screen — real OAuth
 *  ("Login with Reddit"), not a pasted token, so Romiia never sees their
 *  Reddit password. `state` carries their CURRENT Supabase access token
 *  (base64) so reddit-oauth-callback can verify who to attach the resulting
 *  tokens to — see that function's header comment for why this, not a raw
 *  user id, is what closes the CSRF-substitution gap.
 *  duration=permanent requests a refresh_token back, so reddit-post can
 *  silently refresh instead of making them reconnect every ~hour. */
export async function connectReddit(): Promise<void> {
  if (!REDDIT_CLIENT_ID) throw new RedditNotConfiguredError();
  const { data } = await supabase.auth.getSession();
  const jwt = data.session?.access_token;
  if (!jwt) throw new Error("Not signed in.");

  const state = btoa(JSON.stringify({ jwt, origin: window.location.origin }));
  const params = new URLSearchParams({
    client_id: REDDIT_CLIENT_ID,
    response_type: "code",
    state,
    redirect_uri: REDDIT_OAUTH_CALLBACK,
    duration: "permanent",
    scope: "submit identity",
  });
  window.location.href = `${REDDIT_AUTHORIZE_URL}?${params.toString()}`;
}

export interface RedditStatus {
  connected: boolean;
  username: string | null;
}

export async function redditStatus(userId: string): Promise<RedditStatus> {
  const { data, error } = await supabase
    .from("profiles")
    .select("reddit_access_token, reddit_refresh_token, reddit_username")
    .eq("id", userId)
    .maybeSingle<{ reddit_access_token: string | null; reddit_refresh_token: string | null; reddit_username: string | null }>();
  if (error || !data) return { connected: false, username: null };
  return { connected: Boolean(data.reddit_access_token || data.reddit_refresh_token), username: data.reddit_username ?? null };
}

export async function disconnectReddit(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ reddit_access_token: null, reddit_refresh_token: null, reddit_token_expires_at: null, reddit_username: null })
    .eq("id", userId);
  if (error) throw error;
}

/** Submits a self post to `subreddit` on the founder's own connected Reddit
 *  account, via reddit-post (server-side, token never touches the client
 *  beyond what's already stored). Only ever called after the founder has
 *  approved the exact title/text in the Agent's draft-review UI. */
export async function postToReddit(subreddit: string, title: string, text: string): Promise<{ url: string | null }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(REDDIT_POST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ subreddit, title, text }),
  });

  const body = await res.json().catch(() => ({}));
  if (res.status === 400 && body?.error === "not_connected") throw new RedditNotConnectedError();
  if (!res.ok) throw new Error(body?.message || body?.error || `Reddit post failed (${res.status}).`);

  return { url: body?.url ?? null };
}
