import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

// Ported from AIService.swift's ScoreEvidence + ValidationPlan + MarketReality
// + CapitalPlan structs — same field names/shape ValidateCard (GenerateView.swift)
// consumes across its Reality / Demand / Cost tabs. Combined into one ai-proxy
// call here (iOS fires 3 separate model calls in parallel; the web version
// asks for the same JSON shape in a single request to keep it fast/cheap).
export interface ValidationResult {
  // Reality tab
  demand: string; // one sentence: who has this problem + strongest signal
  competition: string; // "Name — gap\nName — gap" (2-3 real competitors)
  monetization: string; // one sentence: revenue model + price point
  successRate: string; // honest realistic ballpark
  // Demand tab
  channel: string; // e.g. "r/smallbusiness"
  url: string;
  post: string; // ready-to-copy outreach message
  target: string; // 48h go/no-go signal
  risks: string[]; // 2-3 short risk phrases
  // Cost tab
  cost: {
    total: string;
    items: { label: string; cost: string; note: string }[];
    monthlyTotal: string;
    founderNote: string;
  };
}

function parseJSON<T>(content: string): T {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  const slice = start >= 0 && end > start ? content.slice(start, end + 1) : content;
  return JSON.parse(slice) as T;
}

/** Web equivalent of AIService.scoreEvidence / validationExperiment /
 *  marketReality / capitalPlan — same "validate" ai-proxy kind/metering
 *  bucket as iOS's Validate card. */
export async function validateIdea(idea: IdeaContent): Promise<ValidationResult> {
  const audience = idea.tags.slice(0, 4).join(", ") || "the target customer";

  const system = `You are a sharp, honest market analyst and demand-test designer for a solo founder's idea.
Return ONLY JSON matching exactly this shape, no prose:
{
  "demand": string (ONE short sentence, max ~20 words — who has this problem and the strongest signal it's real),
  "competition": string (2-3 REAL named competitors, each on its own line as "Name — 3-6 word gap you can win on"),
  "monetization": string (ONE short sentence, max ~20 words — the revenue model + a price point),
  "successRate": string (ONE short honest sentence with a realistic ballpark — most startups fail, don't be rosy),
  "channel": string (the single best REAL active community to test demand this week, e.g. a real subreddit like "r/smallbusiness"),
  "url": string (a direct https link to that exact community),
  "post": string (exact short message/DM to post there to gauge real interest, 2-4 sentences, ends in a clear ask),
  "target": string (a concrete go/no-go signal within 48 hours, e.g. "10+ replies or 20 waitlist emails = build it"),
  "risks": string[] (2-3 short phrases, max ~9 words each, real downside risks incl. human impact),
  "cost": {
    "total": string (rough one-time build cost, e.g. "$50-150"),
    "items": [{"label": string, "cost": string, "note": string}] (3-5 concrete line items),
    "monthlyTotal": string (rough ongoing monthly cost to keep it running),
    "founderNote": string (one honest sentence on what a solo founder should actually spend on first)
  }
}
Be concrete and specific to THIS idea — never generic filler. Only real, defensible facts — no invented statistics or fake company names.`;

  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Problem: ${idea.problem}
Description: ${idea.ideaDescription}
Who it's for: ${audience}
Monetization plan: ${idea.monetization.join(", ")}

Return the validation JSON now.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "validate",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.6,
      max_tokens: 1200,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  const parsed = parseJSON<Partial<ValidationResult>>(content);

  return {
    demand: parsed.demand || "Not enough signal yet — try again.",
    competition: parsed.competition || "",
    monetization: parsed.monetization || "",
    successRate: parsed.successRate || "",
    channel: parsed.channel || "",
    url: parsed.url || "",
    post: parsed.post || "",
    target: parsed.target || "",
    risks: parsed.risks?.length ? parsed.risks : [],
    cost: {
      total: parsed.cost?.total || "",
      items: parsed.cost?.items?.length ? parsed.cost.items : [],
      monthlyTotal: parsed.cost?.monthlyTotal || "",
      founderNote: parsed.cost?.founderNote || "",
    },
  };
}
