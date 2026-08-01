import { supabase } from "./supabaseClient";

const DEPLOY_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/hatchable-deploy";

/** Saves the founder's own Hatchable API token (from
 *  hatchable.com/console/settings/api-keys) onto their profile row. RLS
 *  already restricts `profiles` to `auth.uid() = id`, the same boundary
 *  `founder_profile`/`recovery_email` rely on — this is never readable by
 *  any other account. */
export async function connectHatchable(userId: string, token: string): Promise<void> {
  const clean = token.trim();
  if (!clean) throw new Error("Enter your Hatchable API token first.");
  const { error } = await supabase
    .from("profiles")
    .update({ hatchable_token: clean })
    .eq("id", userId);
  if (error) throw error;
}

/** Clears a saved token (e.g. the user wants to disconnect / re-paste a new one). */
export async function disconnectHatchable(userId: string): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ hatchable_token: null, hatchable_project_id: null, hatchable_slug: null, hatchable_url: null })
    .eq("id", userId);
  if (error) throw error;
}

export interface HatchableStatus {
  connected: boolean;
  url: string | null;
}

/** Whether this account has a Hatchable token saved, and the last known
 *  deployed URL if there's been a deploy before. */
export async function hatchableStatus(userId: string): Promise<HatchableStatus> {
  const { data, error } = await supabase
    .from("profiles")
    .select("hatchable_token, hatchable_url")
    .eq("id", userId)
    .maybeSingle<{ hatchable_token: string | null; hatchable_url: string | null }>();
  if (error || !data) return { connected: false, url: null };
  return { connected: Boolean(data.hatchable_token), url: data.hatchable_url ?? null };
}

export class HatchableNotConnectedError extends Error {
  constructor() {
    super("Connect your Hatchable account in Account Settings first (it's free).");
  }
}

/** Deploys `html` as this idea's app to the founder's own Hatchable account
 *  via the hatchable-deploy edge function (server-side, so the token never
 *  touches this call beyond what's already stored). Reuses the SAME
 *  Hatchable project across every deploy so ordinary use never creates a
 *  second one. */
export async function deployToHatchable(html: string, ideaTitle: string): Promise<{ url: string | null; isDraft: boolean }> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(DEPLOY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ html, ideaTitle }),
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
