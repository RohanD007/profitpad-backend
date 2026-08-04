// Centralized model/provider selection for every AI call the generation
// engine makes — one place to look, one place to change, instead of the
// same `{ provider: "gemini", model: "gemini-2.5-flash" }` literal copy-
// pasted across landingPage.ts/chat.ts. This is the practical version of
// "model roles + a router" for Romiia's actual provider surface (see
// supabase/functions/ai-proxy/index.ts): groq, gemini, and anthropic
// (currently disabled — see ANTHROPIC_AVAILABLE below). There's no fleet of
// interchangeable frontier/fast/vision tiers to route between yet — being
// honest about that here (rather than inventing fake tiers) is the point:
// every role below resolves to a real, currently-working model, and
// upgrading any one role later (a faster patch model, Claude coming back
// online) is a one-line edit in this file instead of a grep-and-replace
// across the codebase.
export type ModelRole =
  | "app_generate" // fresh multi-view app generation — the highest-stakes creative call
  | "app_full_edit" // full-document rewrite fallback for an edit that can't patch
  | "app_patch_edit" // small SEARCH/REPLACE diff — cheap, mechanical, latency-sensitive
  | "app_repair" // targeted fix for ONE concrete JS syntax error — precision over creativity
  | "chat"; // cofounder chat — classification + reply in one call

export interface ModelChoice {
  provider: "groq" | "anthropic" | "gemini";
  model?: string;
}

// Anthropic build calls are paused platform-wide (Anthropic credits
// exhausted 2026-08-03) — see romiia-gemini-provider-stopgap memory. Flip
// this back to true after restoring credits/redeploying, and every
// "app_*" role below reverts to Claude automatically — no other code needs
// to change. Scheduled revert: 2026-08-14.
const ANTHROPIC_AVAILABLE = false;

/** Picks the provider/model for one AI call by its role in the generation
 *  pipeline, instead of each call site hardcoding its own. Every role maps
 *  to a real, working choice today; the comments note what it SHOULD be
 *  once Anthropic is back online. */
export function pickModel(role: ModelRole): ModelChoice {
  switch (role) {
    case "app_generate":
    case "app_full_edit":
      // Real creative/structural work (from-scratch generation, or a
      // full-document rewrite when the cheap patch path can't apply) —
      // wants the most capable model available. Claude sonnet-5 when
      // Anthropic is back; Gemini 2.5 Flash is the strongest option while
      // it's paused.
      return ANTHROPIC_AVAILABLE
        ? { provider: "anthropic", model: "claude-sonnet-5" }
        : { provider: "gemini", model: "gemini-2.5-flash" };

    case "app_patch_edit":
      // Small input, small output, mechanical (find this exact text,
      // replace it) — doesn't need the frontier model's judgment, just
      // needs to be fast and correct. Same underlying model as above for
      // now (there's no smaller/faster tier configured on this account
      // yet), but kept as its own role so swapping in a genuinely
      // lighter/faster model later touches one line here, not every call
      // site that does small edits.
      return { provider: "gemini", model: "gemini-2.5-flash" };

    case "app_repair":
      // Fixing ONE concrete, already-diagnosed error (see checkComplete()
      // in landingPage.ts) — precision matters more than creativity, and
      // the input is small (just the broken snippet + the error), so a
      // fast model is genuinely the right choice here, not a compromise.
      // Claude Haiku is the target once Anthropic is back (cheap + sharp
      // for mechanical fixes); Gemini Flash covers it meanwhile.
      return ANTHROPIC_AVAILABLE
        ? { provider: "anthropic", model: "claude-haiku-4-5-20251001" }
        : { provider: "gemini", model: "gemini-2.5-flash" };

    case "chat":
      // Classification + reply in a single structured-JSON call, low
      // latency expected — Groq's gpt-oss-120b is what both web and iOS
      // already standardize on (see romiia-chat-parity-ios memory).
      return { provider: "groq", model: "openai/gpt-oss-120b" };
  }
}
