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

function cacheKey(ideaId: string): string {
  return `romiia_deepdive_${ideaId}`;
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

function parseJSON<T>(content: string): T {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  const slice = start >= 0 && end > start ? content.slice(start, end + 1) : content;
  return JSON.parse(slice) as T;
}

async function generateDeepDive(idea: IdeaContent, founderContext: string): Promise<DeepDive> {
  const system = `You are a sharp startup strategist. For THIS specific idea, return ONLY JSON with EXACTLY 5 points in each array. Every point is SHORT and scannable — max ~14 words, a punchy fragment, NOT a full paragraph. Be specific: name the real user, channel, number or tactic. NO clichés, NO filler, NO "timing favors this", NO "the market is huge", NO restating the point. Return:
{"pitch":["","","","",""],"moat":["","","","",""],"description":["","","","",""],"monetization":["","","","",""]}
- pitch (5): the one-line positioning; the EXACT ideal customer; their painful problem; a concrete why-now; the sharpest distribution wedge.
- moat (5): what compounds with usage; the switching cost; a data/network/brand edge; why an incumbent won't copy it; the north-star metric.
- description (5): what it is in plain terms; how it works; the ONE killer feature; what makes it different; the lean first-version scope.
- monetization (5): the revenue model; ONE specific recommended price to charge; who pays and why they stay; the upsell path; the unit-economics reality.
Keep every point tight and concrete. Output strictly valid JSON only.`;

  const user = `Idea: ${idea.title}
Problem: ${idea.problem}
Edge: ${idea.advantage}
Details: ${idea.ideaDescription}
Audience: ${idea.tags.join(", ")}
${founderContext.trim() ? `Founder profile: ${founderContext.trim()}` : ""}

Write the 5-point briefing for each section now — specific, accurate, no filler.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "chat",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.45,
      max_tokens: 1600,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  const parsed = parseJSON<Partial<DeepDive>>(content);
  return {
    pitch: parsed.pitch?.length ? parsed.pitch : ["Couldn't generate this yet — try again."],
    moat: parsed.moat?.length ? parsed.moat : [],
    description: parsed.description?.length ? parsed.description : [idea.ideaDescription],
    monetization: parsed.monetization?.length ? parsed.monetization : idea.monetization,
  };
}

/** Cache-or-generate — same "generated once" spirit as IdeaDeepDiveStore. */
export async function loadDeepDive(idea: IdeaContent, ideaId: string, founderContext = ""): Promise<DeepDive> {
  const cached = readCache(ideaId);
  if (cached) return cached;
  const dd = await generateDeepDive(idea, founderContext);
  writeCache(ideaId, dd);
  return dd;
}
