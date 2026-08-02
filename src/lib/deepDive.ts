import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";
import { parseModelJSON, tryRecoverFailedGeneration } from "./aiJsonRepair";

// Direct port of AIService.swift's DeepDive struct + deepDive(...) prompt —
// ONE generation powers both the Strategy sheet (pitch/moat tabs) and the
// Breakdown sheet (description/monetization tabs), exactly as
// IdeaDeepDiveStore does on iOS: generated once, cached, reused by both.
export interface DeepDive {
  pitch: string[]; // 5 points
  moat: string[]; // 5 points
  description: string[]; // 5 points
  monetization: string[]; // 5 points
}

// v2: points went from ~14-word fragments to 2+ full sentences each — bump
// the key so ideas cached under the old short-format prompt regenerate
// instead of silently continuing to show stale fragments forever.
function cacheKey(ideaId: string): string {
  return `romiia_deepdive_v2_${ideaId}`;
}

function readCache(ideaId: string): DeepDive | null {
  try {
    const raw = localStorage.getItem(cacheKey(ideaId));
    return raw ? (JSON.parse(raw) as DeepDive) : null;
  } catch {
    return null;
  }
}

function writeCache(ideaId: string, dd: DeepDive) {
  try {
    localStorage.setItem(cacheKey(ideaId), JSON.stringify(dd));
  } catch {
    // non-fatal
  }
}

/** Never throws — the caller (generateDeepDive) needs to tell the
 *  difference between "got real JSON back" and "model returned garbage",
 *  so a parse failure resolves as `null` instead of rejecting the whole
 *  load. Runs the full repair chain (fence-strip, raw parse, quote repair,
 *  structural/bracket-balance repair — see aiJsonRepair.ts) before giving
 *  up. */
function tryParseJSON<T>(content: string): T | null {
  const parsed = parseModelJSON<T>(content);
  if (!parsed) {
    console.error("[deepDive] Couldn't parse the model's response as JSON even after repair. Raw content:", content);
  }
  return parsed;
}

/** Fills in the shape both the normal success path and the failed_generation
 *  recovery path need — kept in one place so the two don't drift. */
function shapeDeepDive(idea: IdeaContent, parsed: Partial<DeepDive>): DeepDive {
  return {
    pitch: parsed.pitch?.length ? parsed.pitch : ["Missing from the response — try regenerating."],
    moat: parsed.moat?.length ? parsed.moat : ["Missing from the response — try regenerating."],
    description: parsed.description?.length ? parsed.description : [idea.ideaDescription],
    monetization: parsed.monetization?.length ? parsed.monetization : (idea.monetization.length ? idea.monetization : ["Missing from the response — try regenerating."]),
  };
}

/** generateDeepDive previously only guarded against JSON-parse failures —
 *  but callAIProxy itself can throw for several OTHER reasons (not signed
 *  in, free-tier limit hit, a non-2xx from the edge function, a stream
 *  error), and none of those were being caught here. That left `dd` stuck
 *  at null with no visible reason, which renders as an inert "Tap to load"
 *  button — tapping it just re-runs the exact same failing call. This
 *  wraps the ENTIRE generation (network call included) so every failure
 *  mode resolves to a real, readable message instead of a silent reject. */
function fallbackDeepDive(idea: IdeaContent, reason: string): DeepDive {
  const text = `Couldn't generate this — ${reason}`;
  return {
    pitch: [text],
    moat: [text],
    description: [idea.ideaDescription || text],
    monetization: idea.monetization.length ? idea.monetization : [text],
  };
}

/** Root cause of the "json_validate_failed" 400 Groq started throwing once
 *  this prompt got longer/stricter: gpt-oss-120b is a reasoning model — by
 *  default (reasoning_effort "medium") it burns a chunk of max_tokens on
 *  hidden chain-of-thought before it ever writes the JSON answer. A demanding
 *  20-point, "exactly 2 sentences each" schema made it reason harder, eating
 *  most of the budget and leaving little/nothing for the actual JSON —
 *  Groq's own json_object validator then rejects the request outright
 *  server-side (empty failed_generation, since there was nothing to parse).
 *  reasoning_effort:"low" caps that spend; max_tokens raised for headroom
 *  (the groq path in ai-proxy forwards payload uncapped). */
async function generateDeepDive(idea: IdeaContent, founderContext: string): Promise<{ dd: DeepDive; ok: boolean }> {
  const system = `You are a sharp startup strategist. For THIS specific idea, return ONLY JSON with EXACTLY 5 points in each array. Every point is EXACTLY 2 full sentences, roughly 25-40 words total — enough to actually inform a decision, but disciplined, not a punchy fragment and not a long paragraph. Be specific throughout: name the real user, channel, number, tactic or mechanism, and say WHY it matters for this idea specifically. NO clichés, NO filler, NO "timing favors this", NO "the market is huge", NO restating the point without adding anything. Return:
{"pitch":["","","","",""],"moat":["","","","",""],"description":["","","","",""],"monetization":["","","","",""]}
- pitch (5, each exactly 2 sentences): the one-line positioning explained; the EXACT ideal customer and why they're the right first wedge; their painful problem and how they cope with it today; a concrete why-now (what changed that makes this buildable/winnable now); the sharpest distribution wedge and how the first 100 users actually get found.
- moat (5, each exactly 2 sentences): what compounds with usage and why competitors can't easily copy that; the switching cost once someone's in; a data/network/brand edge specific to this idea; why a well-funded incumbent probably won't bother competing directly; the one north-star metric to track and why it's the right one.
- description (5, each exactly 2 sentences): what it is in plain terms a non-technical person would understand; how it actually works end to end; the ONE killer feature and why it's the thing that makes people stay; what makes it meaningfully different from the obvious alternative; the lean first-version scope and what's deliberately left out of v1.
- monetization (5, each exactly 2 sentences): the revenue model and why it fits this specific customer; ONE specific recommended price with the reasoning behind that number; who pays and why they keep paying instead of churning; the upsell or expansion path once someone's a customer; the honest unit-economics reality (cost to serve vs. revenue) at small scale.
Stay within the word budget — going long risks getting cut off. Output strictly valid JSON only, nothing before or after it, no markdown fences. CRITICAL: never use the double-quote character " anywhere inside a string value — not to quote a phrase, a tagline, or a word for emphasis (write the now factor, not the "now" factor). If you want to set a word or phrase apart, use single quotes ('like this') instead — a single stray double-quote inside a value breaks the entire response.`;

  const user = `Idea: ${idea.title}
Problem: ${idea.problem}
Edge: ${idea.advantage}
Details: ${idea.ideaDescription}
Audience: ${idea.tags.join(", ")}
${founderContext.trim() ? `Founder profile: ${founderContext.trim()}` : ""}

Write the 5-point briefing for each section now — specific, accurate, no filler, exactly 2 sentences per point.`;

  try {
    const result = await callAIProxy({
      provider: "groq",
      kind: "chat",
      payload: {
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
        reasoning_effort: "low",
        temperature: 0.45,
        max_tokens: 6000,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
    });

    const content: string = result?.choices?.[0]?.message?.content ?? "";
    const parsed = tryParseJSON<Partial<DeepDive>>(content);
    if (!parsed) {
      return { ok: false, dd: fallbackDeepDive(idea, "the response got cut off or came back malformed. Try again.") };
    }

    return { ok: true, dd: shapeDeepDive(idea, parsed) };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "something went wrong talking to the model.";
    console.error("[deepDive] Generation failed:", err);

    // Groq's json_object validator can reject an otherwise-complete answer
    // outright (400, json_validate_failed) over a single stray quote — the
    // error body still carries that answer back as `failed_generation`.
    // Salvage it instead of showing an error for a generation that actually
    // succeeded.
    const recovered = tryRecoverFailedGeneration<Partial<DeepDive>>(reason);
    if (recovered) {
      console.warn("[deepDive] Recovered a valid answer from a json_validate_failed error body.");
      return { ok: true, dd: shapeDeepDive(idea, recovered) };
    }

    return { ok: false, dd: fallbackDeepDive(idea, reason) };
  }
}

/** Cache-or-generate — same "generated once" spirit as IdeaDeepDiveStore.
 *  Only caches a genuinely successful parse; any failure (network, auth,
 *  limit, malformed response) resolves with a readable fallback instead of
 *  throwing, and is never cached — so the next time this idea's sheet
 *  opens it tries a fresh generation instead of replaying the same
 *  fallback message forever. This function itself never rejects. */
export async function loadDeepDive(idea: IdeaContent, ideaId: string, founderContext = ""): Promise<DeepDive> {
  const cached = readCache(ideaId);
  if (cached) return cached;
  const { dd, ok } = await generateDeepDive(idea, founderContext);
  if (ok) writeCache(ideaId, dd);
  return dd;
}

/** Read-only peek at the cached DeepDive (powers both Strategy's pitch/moat
 *  tabs and Breakdown's description/monetization tabs), if one exists —
 *  never triggers a generation. Used by chat to include current Strategy/
 *  Breakdown content as context and to know whether there's anything yet to
 *  edit. */
export function peekDeepDive(ideaId: string): DeepDive | null {
  return readCache(ideaId);
}

/** Applies a chat-approved patch to specific DeepDive arrays and writes the
 *  result back to the SAME cache loadDeepDive reads — so reopening Strategy
 *  or Breakdown shows the edited content instead of the original
 *  generation. Only the arrays present in `patch` change; every other array
 *  is preserved exactly, in order. Returns null if there's nothing cached
 *  yet (the founder needs to open Strategy or Breakdown once first). */
export function applyDeepDivePatch(ideaId: string, patch: Partial<DeepDive>): DeepDive | null {
  const current = readCache(ideaId);
  if (!current) return null;
  const next: DeepDive = { ...current, ...patch };
  writeCache(ideaId, next);
  return next;
}
