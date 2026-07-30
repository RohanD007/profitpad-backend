import { supabase } from "./supabaseClient";

const AI_PROXY_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/ai-proxy";

export class LimitReachedError extends Error {
  detail: unknown;
  constructor(detail: unknown) {
    super("limit_reached");
    this.detail = detail;
  }
}

/**
 * Calls the shared ai-proxy Edge Function — the exact same one the iOS app
 * calls (see Services/AIService.swift). Provider keys never touch the
 * browser; the function authenticates the caller's Supabase session and
 * meters free-tier usage server-side (consume_credit), so usage limits are
 * shared across iOS and web for the same account.
 */
export async function callAIProxy(opts: {
  provider?: "groq" | "anthropic" | "openai";
  kind: "idea" | "build" | "image" | "chat" | "validate";
  model?: string;
  payload: unknown;
}): Promise<any> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const res = await fetch(AI_PROXY_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      provider: opts.provider ?? "groq",
      kind: opts.kind,
      model: opts.model ?? "",
      payload: opts.payload,
    }),
  });

  if (res.status === 402) {
    const body = await res.json().catch(() => ({}));
    throw new LimitReachedError(body);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`ai-proxy error ${res.status}: ${body}`);
  }
  return res.json();
}
