import { callAIProxy } from "./aiProxy";
import { supabase } from "./supabaseClient";
import type { IdeaContent } from "./ideaContent";

const CACHE_PREFIX = "romiia_landing_html_";

function cacheKey(ideaId: string): string {
  return `${CACHE_PREFIX}${ideaId}`;
}

/** Presentation artifact only — regenerable from the idea's content, so (like
 *  iOS's LandingPageStore disk cache) it deliberately lives OUTSIDE the
 *  encrypted `ideas.enc` blob rather than being added to that shared schema. */
export function cachedLandingHTML(ideaId: string): string | null {
  return localStorage.getItem(cacheKey(ideaId));
}

function setCached(ideaId: string, html: string) {
  try {
    localStorage.setItem(cacheKey(ideaId), html);
  } catch {
    // Storage full/unavailable — non-fatal, page just regenerates next time.
  }
}

function systemPrompt(): string {
  return `You write ONE complete, self-contained HTML landing page for a business idea — production
quality, premium feel, ready to publish today.

HARD RULES:
- ONE complete HTML document starting with <!doctype html> and ending with </html>.
- ALL CSS and JS inline (a single <style> and <script> block). No external stylesheets, no CDN
  scripts, no @import, no <link> tags except a data: favicon if you want one. It must render
  correctly with zero network access besides itself.
- MUST include <meta name="viewport" content="width=device-width, initial-scale=1">.
- Mobile-first, single column, real responsive layout.
- Dark, premium aesthetic: background near #0D0B1F, accent gradient from #A259FF to #F05D23,
  clean modern sans-serif type. Real hierarchy — hero, a few feature/benefit sections, a
  monetization/pricing hint if relevant, a clear call to action, footer.
- Use the idea's REAL title, tagline, description and monetization — never generic placeholder
  copy.
- No external images — use CSS gradients/shapes for visual interest instead.
- Output ONLY the HTML document. No markdown fences, no commentary before or after.`;
}

/** Generates a fresh landing page for `idea` via the shared ai-proxy pipeline
 *  (same "build" kind/metering bucket the iOS Build It flow uses), and caches
 *  it client-side. */
export async function generateLandingPage(idea: IdeaContent, ideaId: string): Promise<string> {
  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Description: ${idea.ideaDescription}
Monetization: ${idea.monetization.join(", ")}
Key actions/features: ${idea.actions.join(", ")}
Target platforms: ${idea.platforms.join(", ")}

Write the complete HTML page now.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "build",
    payload: {
      model: "openai/gpt-oss-120b",
      temperature: 0.7,
      max_tokens: 4000,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: user },
      ],
    },
  });

  let html: string = result?.choices?.[0]?.message?.content ?? "";
  // Strip accidental markdown fences if the model adds them anyway.
  html = html.replace(/^```(?:html)?\n?/i, "").replace(/```$/i, "").trim();
  setCached(ideaId, html);
  return html;
}

/** Returns the cached page if present, else generates and caches a fresh one. */
export async function landingPageHTML(idea: IdeaContent, ideaId: string, force = false): Promise<string> {
  if (!force) {
    const cached = cachedLandingHTML(ideaId);
    if (cached) return cached;
  }
  return generateLandingPage(idea, ideaId);
}

/** Publishes the given HTML to the same public `landing-pages` Storage bucket
 *  the iOS app uses (see supabase_setup.sql) and returns its public URL —
 *  genuinely shareable, works from any device, no app required to view it. */
export async function publishLandingPage(ideaId: string, html: string): Promise<string> {
  const path = `${ideaId}/${Date.now()}.html`;
  const { error } = await supabase.storage
    .from("landing-pages")
    .upload(path, new Blob([html], { type: "text/html" }), {
      contentType: "text/html",
      upsert: true,
    });
  if (error) throw error;
  const { data } = supabase.storage.from("landing-pages").getPublicUrl(path);
  return data.publicUrl;
}
