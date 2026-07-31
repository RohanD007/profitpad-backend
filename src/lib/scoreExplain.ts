import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";
import { repairUnescapedQuotes, tryRecoverFailedGeneration } from "./aiJsonRepair";

// Powers the hero's "Why these scores?" button — referenced in Support.tsx's
// FAQ ("Tap 'Why these scores?' for the reasoning and real companies that
// tried something similar — one from your country and one from abroad")
// but never actually built on the web side until now.
export interface ScoreExample {
  name: string;
  country: string;
  note: string;
}

export interface ScoreExplain {
  demand: string;
  profit: string;
  feasibility: string;
  examples: ScoreExample[];
}

function cacheKey(ideaId: string): string {
  return `romiia_scoreexplain_v1_${ideaId}`;
}
function readCache(ideaId: string): ScoreExplain | null {
  try {
    const raw = localStorage.getItem(cacheKey(ideaId));
    return raw ? (JSON.parse(raw) as ScoreExplain) : null;
  } catch {
    return null;
  }
}
function writeCache(ideaId: string, se: ScoreExplain) {
  try {
    localStorage.setItem(cacheKey(ideaId), JSON.stringify(se));
  } catch {
    // non-fatal
  }
}
/** Never throws — a parse failure (model got cut off or returned malformed
 *  JSON) resolves as `null` instead of rejecting the whole load, so the
 *  caller can fall back to a friendly message instead of leaving the sheet
 *  stuck on its retry state. Strips ```json fences the model sometimes
 *  adds despite being told not to. */
function tryParseJSON<T>(content: string): T | null {
  let text = content.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  const slice = start >= 0 && end > start ? text.slice(start, end + 1) : text;
  try {
    return JSON.parse(slice) as T;
  } catch {
    // Second attempt: the model likely quoted a short phrase for emphasis
    // with a literal `"` instead of escaping it — repair that before
    // giving up.
    try {
      return JSON.parse(repairUnescapedQuotes(slice)) as T;
    } catch (err) {
      console.error("[scoreExplain] Couldn't parse the model's response as JSON. Raw content:", content);
      return null;
    }
  }
}

/** Fills in the shape both the normal success path and the failed_generation
 *  recovery path need — kept in one place so the two don't drift. */
function shapeScoreExplain(parsed: Partial<ScoreExplain>): ScoreExplain {
  return {
    demand: parsed.demand || "Missing from the response — try regenerating.",
    profit: parsed.profit || "Missing from the response — try regenerating.",
    feasibility: parsed.feasibility || "Missing from the response — try regenerating.",
    examples: parsed.examples?.length ? parsed.examples.slice(0, 2) : [],
  };
}

/** Best-effort "your country" from the browser locale's region subtag — no
 *  geolocation permission, no server round-trip. Falls back to a neutral
 *  phrase the prompt can still work with if the locale has no region. */
function guessRegion(): string {
  try {
    const locale = navigator.language || "en-US";
    const code = locale.split("-")[1];
    if (code) {
      const names = new Intl.DisplayNames(["en"], { type: "region" });
      const region = names.of(code.toUpperCase());
      if (region) return region;
    }
  } catch {
    // Intl.DisplayNames not available — fall through
  }
  return "a major startup market";
}

/** Same fix as deepDive.ts: this used to only guard the JSON-parse step, so
 *  any OTHER failure from callAIProxy (not signed in, free-tier limit,
 *  non-2xx from the edge function) fell straight through uncaught, leaving
 *  the sheet stuck on a "Tap to load" that just re-ran the same failing
 *  call. Wraps the whole generation so every failure resolves to a real,
 *  readable message instead of a silent reject. */
function fallbackText(reason: string): string {
  return `Couldn't generate this — ${reason}`;
}

/** Same root cause as deepDive.ts's json_validate_failed fix: gpt-oss-120b
 *  spends part of max_tokens on hidden reasoning before writing JSON, and a
 *  demanding schema pushed that over budget, tripping Groq's server-side
 *  json_object validator (400, empty failed_generation) before we ever got
 *  content to parse. reasoning_effort:"low" + more max_tokens headroom. */
async function generateScoreExplain(idea: IdeaContent): Promise<{ se: ScoreExplain; ok: boolean }> {
  const region = guessRegion();

  const system = `You are a sharp startup analyst explaining WHY an idea got the scores it did, to a solo founder deciding whether to build it.
Return ONLY JSON, no prose, no markdown fences, matching exactly this shape:
{
  "demand": string (exactly 2 full sentences, ~25-40 words: who actually has this problem, the strongest real signal it's true, and the biggest risk to that demand),
  "profit": string (exactly 2 full sentences, ~25-40 words: the realistic revenue potential, who would actually pay and why, and the biggest margin or pricing risk),
  "feasibility": string (exactly 2 full sentences, ~25-40 words: what makes this buildable or hard for a solo founder specifically, and the riskiest technical or operational part),
  "examples": [
    {"name": string, "country": string, "note": string (1-2 full sentences on what actually happened to it — succeeded, pivoted, got acquired, or failed, and why)},
    {"name": string, "country": string, "note": string}
  ]
}
For "examples": name exactly 2 REAL companies or products (not this idea's own name) that tried something meaningfully similar. The first should be based in or near ${region} if a real, relevant one genuinely exists — otherwise pick whichever real one is most relevant. The second should be from a different country. Never invent a fake company; if unsure a name is real, pick a different one you're confident about.
Stay within the word budgets — going long risks getting cut off. Write in full sentences, not fragments. Be specific and concrete — no filler like 'the market is huge' or 'timing is right'. CRITICAL: never use the double-quote character " anywhere inside a string value — not to quote a phrase, a tagline, or a word for emphasis. If you want to set a word or phrase apart, use single quotes ('like this') instead — a single stray double-quote inside a value breaks the entire response.`;

  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Problem: ${idea.problem}
Edge: ${idea.advantage}
Details: ${idea.ideaDescription}
Scores — Demand: ${idea.score}/100, Profit: ${idea.monetizationPotential}/100, Feasibility: ${idea.potential}/100

Explain these three scores and name the 2 real examples now.`;

  try {
    const result = await callAIProxy({
      provider: "groq",
      kind: "chat",
      payload: {
        model: "openai/gpt-oss-120b",
        response_format: { type: "json_object" },
        reasoning_effort: "low",
        temperature: 0.5,
        max_tokens: 3200,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
    });

    const content: string = result?.choices?.[0]?.message?.content ?? "";
    const parsed = tryParseJSON<Partial<ScoreExplain>>(content);
    if (!parsed) {
      const text = fallbackText("the response got cut off or came back malformed. Try again.");
      return { ok: false, se: { demand: text, profit: text, feasibility: text, examples: [] } };
    }

    return { ok: true, se: shapeScoreExplain(parsed) };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "something went wrong talking to the model.";
    console.error("[scoreExplain] Generation failed:", err);

    // Groq's json_object validator can reject an otherwise-complete answer
    // outright (400, json_validate_failed) over a single stray quote — the
    // error body still carries that answer back as `failed_generation`.
    // Salvage it instead of showing an error for a generation that actually
    // succeeded.
    const recovered = tryRecoverFailedGeneration<Partial<ScoreExplain>>(reason);
    if (recovered) {
      console.warn("[scoreExplain] Recovered a valid answer from a json_validate_failed error body.");
      return { ok: true, se: shapeScoreExplain(recovered) };
    }

    const text = fallbackText(reason);
    return { ok: false, se: { demand: text, profit: text, feasibility: text, examples: [] } };
  }
}

/** Cache-or-generate, same spirit as loadDeepDive — generated once per idea,
 *  reused after that instead of re-billing the model on every open. Only
 *  caches a genuinely successful parse, so a cut-off/malformed response
 *  doesn't get stuck being replayed forever. */
export async function loadScoreExplain(idea: IdeaContent, ideaId: string): Promise<ScoreExplain> {
  const cached = readCache(ideaId);
  if (cached) return cached;
  const { se, ok } = await generateScoreExplain(idea);
  if (ok) writeCache(ideaId, se);
  return se;
}
