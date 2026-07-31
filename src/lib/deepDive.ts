import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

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
 *  difference between "got real JSON back" and "model returned garbage or
 *  got cut off mid-object", so a parse failure resolves as `null` instead
 *  of rejecting the whole load. Strips ```json fences the model sometimes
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
  } catch (err) {
    console.error("[deepDive] Couldn't parse the model's response as JSON (likely got cut off or malformed). Raw content:", content);
    return null;
  }
}

const FALLBACK_POINT = "Couldn't generate this yet — close and reopen this tab to try again.";

async function generateDeepDive(idea: IdeaContent, founderContext: string): Promise<{ dd: DeepDive; ok: boolean }> {
  const system = `You are a sharp startup strategist. For THIS specific idea, return ONLY JSON with EXACTLY 5 points in each array. Every point is EXACTLY 2 full sentences, roughly 25-40 words total — enough to actually inform a decision, but disciplined, not a punchy fragment and not a long paragraph. Be specific throughout: name the real user, channel, number, tactic or mechanism, and say WHY it matters for this idea specifically. NO clichés, NO filler, NO "timing favors this", NO "the market is huge", NO restating the point without adding anything. Return:
{"pitch":["","","","",""],"moat":["","","","",""],"description":["","","","",""],"monetization":["","","","",""]}
- pitch (5, each exactly 2 sentences): the one-line positioning explained; the EXACT ideal customer and why they're the right first wedge; their painful problem and how they cope with it today; a concrete why-now (what changed that makes this buildable/winnable now); the sharpest distribution wedge and how the first 100 users actually get found.
- moat (5, each exactly 2 sentences): what compounds with usage and why competitors can't easily copy that; the switching cost once someone's in; a data/network/brand edge specific to this idea; why a well-funded incumbent probably won't bother competing directly; the one north-star metric to track and why it's the right one.
- description (5, each exactly 2 sentences): what it is in plain terms a non-technical person would understand; how it actually works end to end; the ONE killer feature and why it's the thing that makes people stay; what makes it meaningfully different from the obvious alternative; the lean first-version scope and what's deliberately left out of v1.
- monetization (5, each exactly 2 sentences): the revenue model and why it fits this specific customer; ONE specific recommended price with the reasoning behind that number; who pays and why they keep paying instead of churning; the upsell or expansion path once someone's a customer; the honest unit-economics reality (cost to serve vs. revenue) at small scale.
Stay within the word budget — going long risks getting cut off. Output strictly valid JSON only, nothing before or after it, no markdown fences.`;

  const user = `Idea: ${idea.title}
Problem: ${idea.problem}
Edge: ${idea.advantage}
Details: ${idea.ideaDescription}
Audience: ${idea.tags.join(", ")}
${founderContext.trim() ? `Founder profile: ${founderContext.trim()}` : ""}

Write the 5-point briefing for each section now — specific, accurate, no filler, exactly 2 sentences per point.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "chat",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.45,
      max_tokens: 4096,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  const parsed = tryParseJSON<Partial<DeepDive>>(content);
  const ok = parsed !== null;
  const p = parsed ?? {};

  return {
    ok,
    dd: {
      pitch: p.pitch?.length ? p.pitch : [FALLBACK_POINT],
      moat: p.moat?.length ? p.moat : [FALLBACK_POINT],
      description: p.description?.length ? p.description : [idea.ideaDescription],
      monetization: p.monetization?.length ? p.monetization : (idea.monetization.length ? idea.monetization : [FALLBACK_POINT]),
    },
  };
}

/** Cache-or-generate — same "generated once" spirit as IdeaDeepDiveStore.
 *  Only caches a genuinely successful parse; if the model's response got
 *  cut off or came back malformed, nothing is written, so the NEXT time
 *  this idea's sheet opens it tries a fresh generation instead of being
 *  stuck showing the same fallback message forever. */
export async function loadDeepDive(idea: IdeaContent, ideaId: string, founderContext = ""): Promise<DeepDive> {
  const cached = readCache(ideaId);
  if (cached) return cached;
  const { dd, ok } = await generateDeepDive(idea, founderContext);
  if (ok) writeCache(ideaId, dd);
  return dd;
}
