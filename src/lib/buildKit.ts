import { callAIProxy } from "./aiProxy";
import type { IdeaContent } from "./ideaContent";

// Verbatim port of AIService.generateBuildKit — turns an idea into mvpFeatures
// (the smallest usable v1), a stack, and one copy-paste builderPrompt for an
// AI app builder (Lovable, Base44, v0, Bolt). builderPrompt always stays
// English per the source's LANGUAGE OVERRIDE rule (the website has no
// localization yet, so this is a no-op here, but keeps the prompt intact).
export interface BuildKit {
  mvpFeatures: string[];
  stack: string[];
  builderPrompt: string;
}

const CACHE_PREFIX = "romiia_buildkit_";

function systemPrompt(): string {
  return `You turn a business idea into a build plan an AI builder (Lovable, Base44, v0, Bolt for web; or a native app via SwiftUI / React Native / Expo / Flutter) can execute. Return ONLY JSON:
{"mvpFeatures":["..."],"stack":["..."],"builderPrompt":"..."}
- mvpFeatures: the 5-7 SMALLEST features needed for a usable v1 — short, concrete, specific to THIS idea.
- stack: 3-5 concrete tech choices that FIT THE TARGET PLATFORM. For a web app: e.g. "React + Tailwind", "Supabase (auth + Postgres)", "Stripe". For an iOS app: "SwiftUI", "Swift", "Supabase/Firebase". For Android or cross-platform: "React Native (Expo)" or "Flutter". Pick what suits the platform and the founder's skills.
- builderPrompt: ONE detailed, copy-paste prompt (220-340 words) that tells an AI app builder to build a COMPLETE, fully-functional, production-ready, DEPLOYABLE app for THIS idea — not a mockup or landing page. It MUST require: every core screen built and every button/form actually working; the full data model (tables/entities + key fields); authentication (sign up / log in) where relevant; a real backend + database (e.g. Supabase/Postgres or Firebase) with create/read/update/delete wired end to end; sensible seed data; empty, loading and error states; a polished, responsive, on-brand UI; and clear deployment steps. If it's a MOBILE APP, target that (React Native/Expo or SwiftUI) AND also ask for a matching marketing landing page. Specific to this idea — name real screens, entities and flows; no generic filler, no placeholders, no "coming soon".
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
    builderPrompt: parsed.builderPrompt?.trim() || "",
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
