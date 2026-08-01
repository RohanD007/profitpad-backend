import { supabase } from "./supabaseClient";

const DEPLOY_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/hatchable-deploy";

/** Saves the founder's own Hatchable API token (from
 *  hatchable.com/console/settings/api-keys) onto their profile row. RLS
 *  already restricts `profiles` to `auth.uid() = id`, the same boundary
 *  `founder_profile`/`recovery_email` rely on — this is never readable by
 *  any other account. One token per account; each individual idea still
 *  gets its own Hatchable project (see deployToHatchable). */
export async function connectHatchable(userId: string, token: string): Promise<void> {
  const clean = token.trim();
  if (!clean) throw new Error("Enter your Hatchable API token first.");
  const { error } = await supabase
    .from("profiles")
    .update({ hatchable_token: clean })
    .eq("id", userId);
  if (error) throw error;
}

/** Clears the saved token. Doesn't touch anything already deployed — those
 *  sites keep running on Hatchable's own servers; this just disconnects
 *  Romiia from making further deploys until reconnected. */
export async function disconnectHatchable(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ hatchable_token: null })
    .eq("id", userId);
  if (error) throw error;
}

export interface HatchableStatus {
  connected: boolean;
}

/** Whether this account has a Hatchable token saved. */
export async function hatchableStatus(userId: string): Promise<HatchableStatus> {
  const { data, error } = await supabase
    .from("profiles")
    .select("hatchable_token")
    .eq("id", userId)
    .maybeSingle<{ hatchable_token: string | null }>();
  if (error || !data) return { connected: false };
  return { connected: Boolean(data.hatchable_token) };
}

export class HatchableNotConnectedError extends Error {
  constructor() {
    super("Connect your Hatchable account in Account Settings first (it's free).");
  }
}

/** Deploys `html` as THIS idea's app to the founder's own Hatchable account
 *  via the hatchable-deploy Edge Function (server-side, so the token never
 *  touches this call beyond what's already stored). Each idea gets its OWN
 *  Hatchable project — reused across re-deploys of that same idea, but never
 *  shared with any other idea — and the resulting live URL is persisted onto
 *  that idea's row in the `ideas` table (see StoredIdea.liveUrl), so it
 *  survives a refresh and shows up on every device signed into the account. */
export async function deployToHatchable(
  html: string,
  ideaTitle: string,
  ideaId: string,
): Promise<{ url: string | null; isDraft: boolean }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(DEPLOY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ html, ideaTitle, ideaId }),
  });

  const body = await res.json().catch(() => ({}));

  if (res.status === 400 && body?.error === "not_connected") {
    throw new HatchableNotConnectedError();
  }
  if (!res.ok) {
    throw new Error(body?.message || body?.error || `Deploy failed (${res.status}).`);
  }

  return { url: body?.url ?? null, isDraft: Boolean(body?.isDraft) };
}
