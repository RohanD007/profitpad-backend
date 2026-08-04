import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

// Turns an idea into mvpFeatures (the smallest usable v1) and a stack — the
// "Your v1 — the core" section of the Build It sheet. Used to also generate
// a copy-paste builderPrompt for external AI app builders (Lovable, Base44,
// v0), but that whole section was removed from Build It: Romiia builds and
// runs the real app itself now (see landingPage.ts), so sending the founder
// off to paste a prompt into someone else's tool was redundant busywork —
// dropped here too so generation isn't spending tokens/latency on unused
// output.
export interface BuildKit {
  mvpFeatures: string[];
  stack: string[];
}

const CACHE_PREFIX = "romiia_buildkit_";

function systemPrompt(): string {
  return `You turn a business idea into a lean build plan. Return ONLY JSON:
{"mvpFeatures":["..."],"stack":["..."]}
- mvpFeatures: the 5-7 SMALLEST features needed for a usable v1 — short, concrete, specific to THIS idea.
- stack: 3-5 concrete tech choices that FIT THE TARGET PLATFORM. For a web app: e.g. "React + Tailwind", "Supabase (auth + Postgres)", "Stripe". For an iOS app: "SwiftUI", "Swift", "Supabase/Firebase". For Android or cross-platform: "React Native (Expo)" or "Flutter". Pick what suits the platform and the founder's skills.
Output strictly valid JSON only.`;
}

export async function generateBuildKit(idea: IdeaContent, founderContext = ""): Promise<BuildKit> {
  const founderHint = founderContext.trim() ? `\n\nTHE FOUNDER (match the stack and plan to what they can actually build):\n${founderContext.trim()}` : "";
  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Problem it solves: ${idea.problem}
Who it's for: ${idea.advantage}
Target platform(s): ${idea.platforms.join(", ")}
Details: ${idea.ideaDescription}${founderHint}

Produce the build kit JSON now.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "build",
    payload: {
      model: "openai/gpt-oss-120b",
      response_format: { type: "json_object" },
      temperature: 0.6,
      max_tokens: 1600,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: user },
      ],
    },
  });

  const content: string = result?.choices?.[0]?.message?.content ?? "";
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  const jsonSlice = start >= 0 && end > start ? content.slice(start, end + 1) : content;
  const parsed = JSON.parse(jsonSlice) as Partial<BuildKit>;
  return {
    mvpFeatures: parsed.mvpFeatures?.length ? parsed.mvpFeatures : [],
    stack: parsed.stack?.length ? parsed.stack : [],
  };
}

export function cachedBuildKit(ideaId: string): BuildKit | null {
  const raw = localStorage.getItem(CACHE_PREFIX + ideaId);
  if (!raw) return null;
  try { return JSON.parse(raw) as BuildKit; } catch { return null; }
}

export async function loadBuildKit(idea: IdeaContent, ideaId: string, founderContext = "", force = false): Promise<BuildKit> {
  if (!force) {
    const cached = cachedBuildKit(ideaId);
    if (cached) return cached;
  }
  const kit = await generateBuildKit(idea, founderContext);
  localStorage.setItem(CACHE_PREFIX + ideaId, JSON.stringify(kit));
  return kit;
}
