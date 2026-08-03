import { supabase } from "./supabaseClient";

const AI_PROXY_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/ai-proxy";

export class LimitReachedError extends Error {
  detail: unknown;
  constructor(detail: unknown) {
    super("limit_reached");
    this.detail = detail;
  }
}

/** How long to wait before giving up on a call, by kind — "build" calls edit
 *  or generate a complete, potentially large HTML document (up to 24k output
 *  tokens, sometimes with a big EXISTING document as input too — an edit on
 *  an already-generated multi-view app resends the whole current document as
 *  context, which is real prefill time on top of the same output budget a
 *  fresh generation has, so edits can legitimately run longer than a fresh
 *  generation from short idea fields). The ai-proxy edge function itself
 *  streams for up to ~400s wall-clock (see supabase/functions/ai-proxy —
 *  headers flush immediately so the host's short "did you respond" window
 *  never trips); this is set just under that so a genuinely-still-working
 *  generation is never killed client-side before the one ceiling that
 *  actually matters. Every other kind gets a still-generous 2 minutes.
 *  Without any timeout, a stalled connection (edge function killed
 *  mid-stream, network hiccup) left the caller's promise pending forever —
 *  e.g. a website edit stuck on "Updating…" with no way out, since nothing
 *  ever resolved or rejected. */
function defaultTimeoutMs(kind: string): number {
  return kind === "build" ? 370_000 : 120_000;
}

/**
 * Calls the shared ai-proxy Edge Function — the exact same one the iOS app
 * calls (see Services/AIService.swift). Provider keys never touch the
 * browser; the function authenticates the caller's Supabase session and
 * meters free-tier usage server-side (consume_credit), so usage limits are
 * shared across iOS and web for the same account.
 *
 * Always resolves or rejects within `timeoutMs` (default depends on `kind`,
 * see defaultTimeoutMs) — pass `timeoutMs: 0` to disable. A timeout aborts
 * the underlying request/stream and rejects with a friendly error, so a
 * hung connection always eventually fails loudly instead of leaving the
 * caller waiting indefinitely.
 */
export async function callAIProxy(opts: {
  provider?: "groq" | "anthropic" | "openai" | "gemini";
  kind: "idea" | "build" | "image" | "chat" | "validate";
  model?: string;
  payload: unknown;
  timeoutMs?: number;
}): Promise<any> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Not signed in.");

  const timeoutMs = opts.timeoutMs ?? defaultTimeoutMs(opts.kind);
  const controller = new AbortController();
  const timer = timeoutMs > 0 ? window.setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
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
      signal: controller.signal,
    });

    if (res.status === 402) {
      const body = await res.json().catch(() => ({}));
      throw new LimitReachedError(body);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`ai-proxy error ${res.status}: ${body}`);
    }

    // The "anthropic" provider path streams back newline-delimited JSON events
    // (application/x-ndjson) instead of a single JSON body — the edge function
    // flushes response headers immediately so a slow/premium Claude generation
    // never trips the platform's "did you respond yet" timeout, then streams
    // the actual text over the full request lifetime. Every other provider
    // still returns a single OpenAI-shaped JSON object.
    const contentType = res.headers.get("content-type") ?? "";
    if (contentType.includes("ndjson")) {
      if (!res.body) throw new Error("ai-proxy returned an empty stream.");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let text = "";
      let streamError: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line) continue;
          try {
            const evt = JSON.parse(line) as { t: string; v?: string };
            if (evt.t === "delta" && evt.v) text += evt.v;
            else if (evt.t === "error") streamError = evt.v ?? "stream error";
          } catch {
            // ignore malformed/partial line
          }
        }
      }

      if (!text && streamError) throw new Error(streamError);
      // Same OpenAI-compatible shape every other provider returns, so callers
      // never need to know which path actually served the request.
      return { choices: [{ message: { role: "assistant", content: text } }] };
    }

    return await res.json();
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "This is taking longer than expected and timed out — try again, maybe as a smaller/simpler change.",
      );
    }
    throw err;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}
