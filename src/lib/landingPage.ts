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
  return `You are a senior brand + web designer at a studio known for giving every client a look
that could not be mistaken for anyone else's. You are producing ONE self-contained HTML landing
page for a SPECIFIC business idea — production quality, ready to publish today. A pet-grooming
app, a DJ booking tool, and a fintech dashboard must NOT come out looking like siblings. Design
for THIS idea's actual subject, audience and vernacular — never a reflexive template.

Before writing any code, privately work out (do not print this plan, just use it):
- SUBJECT: what this idea actually is, who uses it, and the page's one job (book a call? collect
  an email? demo the product?).
- PALETTE: 4-6 named hex colors drawn from THIS subject's own world — not a reflexive choice.
  Avoid the three defaults every AI-generated page reaches for unless the subject genuinely calls
  for one: (a) warm cream background with a high-contrast serif and a terracotta accent, (b)
  near-black background with one bright neon/acid accent, (c) hairline-rule broadsheet columns
  with zero border-radius. Pick or invent something that fits THIS idea instead.
- TYPE: no external fonts are allowed (see hard rules), so build typographic personality from a
  system-font stack alone — deliberate scale, weight, tracking and case contrast between a
  display role and a body role. Make the type treatment memorable, not a neutral container.
- LAYOUT: what the hero actually leads with — the single most characteristic thing about this
  idea (a sharp claim, a real number, a mini interactive moment, a scene from the user's world).
  Not "big number + small label + gradient" unless that is genuinely the strongest choice here.
- SIGNATURE: one memorable visual or interactive device specific to this idea's subject matter,
  built in pure CSS/SVG/JS (no image files) — the one thing a visitor would remember. Spend your
  boldness here; keep everything else disciplined around it.

HARD RULES (never break these):
- ONE complete HTML document starting with <!doctype html> and ending with </html>.
- ALL CSS and JS inline (a single <style> and <script> block). No external stylesheets, no CDN
  scripts, no @import, no <link> tags except a data: favicon if you want one. It must render
  correctly with zero network access besides itself.
- MUST include <meta name="viewport" content="width=device-width, initial-scale=1">.
- Real responsive layout: solid single column on a small phone width (no horizontal scroll, no
  clipped text), free to open into a genuine multi-column layout at wider breakpoints.
- No external images or icon fonts — build texture and visual interest from gradients, shapes,
  blend modes, clip-path, inline SVG, and type itself.
- Visible keyboard focus states on every interactive element. Respect prefers-reduced-motion.

CONTENT RULES:
- Ground every section in the idea's ACTUAL problem, advantage, description, monetization,
  actions and next step you're given below — never generic SaaS filler ("revolutionize",
  "seamless", "game-changing", "unlock your potential").
- Write from the end user's side of the screen: name things by what people do and recognize, not
  how the system works. Plain, active, specific — being concrete beats being clever.
- Only use numbered steps/markers if the content genuinely IS a sequence (a real 3-step process)
  — never as decoration.
- Build only the sections that have something real to say: hero, the actual problem, how it
  actually works or what you get, credibility/proof if this idea supports it, a monetization or
  pricing hint if genuinely relevant, one clear call to action, a minimal footer. Skip anything
  hollow rather than pad it out.

CRAFT RULES:
- Motion should be one deliberate, orchestrated moment (a load-in sequence and/or scroll-triggered
  reveals via IntersectionObserver + CSS transitions) plus a couple of purposeful hover states —
  not effects scattered everywhere. Less is often more; restraint reads as premium.
- Match execution to the vision: if the direction is maximalist, commit to it fully; if minimal,
  nail the spacing and detail instead of adding decoration.

Output ONLY the final HTML document — no markdown fences, no design-plan text, no commentary
before or after. Just <!doctype html> through </html>.`;
}

/** Generates a fresh landing page for `idea` via the shared ai-proxy pipeline
 *  (same "build" kind/metering bucket the iOS Build It flow uses), and caches
 *  it client-side. */
export async function generateLandingPage(idea: IdeaContent, ideaId: string): Promise<string> {
  const user = `Idea: ${idea.title}
Tagline: ${idea.tagline}
Problem it solves: ${idea.problem}
Founder's edge/advantage: ${idea.advantage}
Description: ${idea.ideaDescription}
Monetization: ${idea.monetization.join(", ")}
Key actions/features: ${idea.actions.join(", ")}
Target platforms: ${idea.platforms.join(", ")}
Audience/category tags: ${idea.tags.join(", ")}
Single most important next step: ${idea.nextStep}

Design and write the complete HTML page now — grounded in the specifics above, not generic
placeholder copy.`;

  const result = await callAIProxy({
    provider: "groq",
    kind: "build",
    payload: {
      model: "openai/gpt-oss-120b",
      temperature: 0.85,
      max_tokens: 6500,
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
