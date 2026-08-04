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
 *  or generate a complete, potentially large HTML document (up to 32k output
 *  tokens, sometimes with a big EXISTING document as input too — an edit on
 *  an already-generated multi-view app resends the whole current document as
 *  context, which is real prefill time on top of the same output budget a
 *  fresh generation has, so edits can legitimately run longer than a fresh
 *  generation from short idea fields).
 *
 *  IMPORTANT — this ceiling is NOT the real constraint for "build" calls:
 *  Supabase's own Edge Function wall-clock limit is 150s on the Free plan
 *  and 400s on paid plans (see
 *  https://supabase.com/docs/guides/functions/limits) — the platform kills
 *  the function's worker at that point regardless of what this client-side
 *  timeout says, and does so SILENTLY from this client's point of view: the
 *  ndjson stream just ends (no explicit {t:"error"} event), so whatever
 *  partial text arrived looks like a normal, if short, response. A prior
 *  version of this comment wrongly assumed ~400s applied unconditionally,
 *  which masked exactly this failure mode for heavy generations (a
 *  payment/checkout-archetype mini-app) that were quietly getting killed by
 *  the REAL (150s, on Free) platform ceiling well before either this
 *  client-side timeout or the model's own max_tokens budget was reached —
 *  see romiia-blank-app-jsstructure-fix memory. If this project is on the
 *  Free plan and complex ideas keep truncating even after
 *  systemPrompt()'s DEMO CHECKOUT is kept lean, the durable fix is
 *  upgrading the Supabase plan (150s -> 400s), not raising numbers here.
 *  Every other kind gets a still-generous 2 minutes. Without any timeout, a
 *  stalled connection (edge function killed mid-stream, network hiccup)
 *  left the caller's promise pending forever — e.g. a website edit stuck on
 *  "Updating…" with no way out, since nothing ever resolved or rejected. */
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
  /** Called with each incremental text chunk AND the full accumulated text
   *  so far, as it streams in — only fires for the "anthropic" ndjson path
   *  (every other provider/path already returns in one shot, nothing to
   *  stream). Purely a UI progress hook: the returned Promise still resolves
   *  with the complete final text exactly as before, so existing callers
   *  that don't pass this keep working unchanged. This is what makes a
   *  generation/edit feel like Lovable — watching real content appear
   *  instead of staring at a blind spinner for the same wall-clock time. */
  onDelta?: (chunk: string, fullTextSoFar: string) => void;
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
            if (evt.t === "delta" && evt.v) {
              text += evt.v;
              opts.onDelta?.(evt.v, text);
            } else if (evt.t === "error") streamError = evt.v ?? "stream error";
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
