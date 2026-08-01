import { callAIProxy } from "./aiProxy";
import { supabase } from "./supabaseClient";
import type { IdeaContent } from "./ideaContent";

// Landing-page generation follows the "design-dna" skill's 3-dimension
// framework (design_system tokens, design_style qualitative feel,
// visual_effects) — see systemPrompt() below. There's no reference image/URL
// to extract from here, so this is the skill's "content without DNA JSON"
// path: the model invents a coherent DNA for each idea's own subject, then
// generates from it in a single pass (kept single-call for latency/cost —
// see romiia-ai-proxy-prices-redeploy memory).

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

Before writing any code, privately derive this idea's own Design DNA across three dimensions —
a real design profile you invent for THIS subject, not a template (do not print it, just use it
to drive every decision below):

DIMENSION 1 — design_system (measurable tokens):
- color: primary/secondary/accent as 4-6 named hex values drawn from THIS subject's own world —
  not a reflexive choice. Avoid the three defaults every AI-generated page reaches for unless the
  subject genuinely calls for one: (a) warm cream background with a high-contrast serif and a
  terracotta accent, (b) near-black background with one bright neon/acid accent, (c) hairline-rule
  broadsheet columns with zero border-radius. Pick or invent something that fits THIS idea instead.
- typography: no external fonts are allowed (see hard rules), so build a real type scale from a
  system-font stack alone — display/heading/body/caption sizes, weights, line-heights and tracking
  that are deliberately different from each other, not a neutral default stack.
- spacing & layout: pick a content density (compact/comfortable/spacious) and a section rhythm
  that suit this subject, and commit to it consistently rather than improvising per-section.
- shape & elevation: pick one border-radius language (sharp/soft/pill) and one shadow style
  (none/soft-diffused/hard-drop/layered) and apply them consistently across buttons, cards, inputs.
- motion: pick one easing/duration personality (minimal-functional, cinematic, playful-bouncy) and
  reuse it across every transition and animation on the page instead of mixing feels.

DIMENSION 2 — design_style (qualitative feel):
- mood: 3-5 mood words specific to this idea (e.g. "clinical, calm, precise" vs. "loud, playful,
  kinetic") that should be legible in the finished page, not just this internal note.
- genre/personality: what kind of thing does this page read as (indie-creative, corporate-SaaS,
  luxury-editorial, technical-utility, neo-brutalist, warm-human) — and what would it sound like
  as a person (confident? meticulous? scrappy? reassuring?).
- composition: what leads the hero — the single most characteristic thing about this idea (a sharp
  claim, a real number, a mini interactive moment, a scene from the user's world). Not "big number
  + small label + gradient" unless that is genuinely the strongest choice here.

DIMENSION 3 — visual_effects (special rendering, CSS/SVG/vanilla-JS only — no CDN libraries per
the hard rules below, so stay in the lightweight performance tier: CSS animations, SVG, Canvas 2D,
vanilla JS):
- background_effects: pick ONE type — gradient-animation (drifting blurred blobs or a shifting
  mesh gradient), noise-field, or none — and build it as required feature #2 below.
- text_effects (optional, use only where it earns its keep): gradient-fill headline, split-letter
  reveal-on-scroll, or none.
- glassmorphism (optional): layered translucent panels with backdrop-filter blur, if it fits the
  mood — a "glass/depth" direction reads very differently from a "flat, high-contrast" one.
- One memorable SIGNATURE device specific to this idea's subject matter, built in pure CSS/SVG/JS
  (no image files) — the one thing a visitor would remember. Spend your boldness here; keep
  everything else disciplined around the tokens above rather than improvising new ones per section.

HARD RULES (never break these):
- You have a limited output budget. Finishing a complete, valid document matters MORE than
  elaborateness — if you're running low on room, simplify (fewer sections, simpler CSS, less
  commentary) rather than risk leaving the document unfinished. NEVER stop before the closing
  </html> tag. Write lean: no code comments, no extra whitespace, minified-ish but readable CSS.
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

REQUIRED FEATURES — every page must ship with ALL FIVE of these, fully working, not sprinkled in
half-heartedly. This is not optional polish, it is the baseline:

1. TOP NAVIGATION. A fixed/sticky header: the idea's name/wordmark on the left, 3-5 links to the
   page's own sections on the right (smooth-scroll to their anchors, e.g. #problem #features
   #pricing #start). On narrow screens (below ~760px) collapse those links behind a hamburger
   icon button that opens a full mobile menu with a real slide/fade transition, and closes again
   on link click or a close (✕) tap. The header should visibly react once the page is scrolled
   (e.g. gain a background blur/tint) so it stays legible over any content beneath it.

2. A LIVING BACKGROUND. The page must feel alive, not flat — pick ONE strong technique and commit
   to it: 2-4 large soft blurred gradient blobs that slowly drift/pulse via CSS @keyframes (long,
   15-30s ease-in-out infinite alternate loops, transform + opacity only); or an animated gradient
   mesh that shifts hue/position over time; or a subtle CSS/SVG particle or grid field with slow
   motion. It should read as premium ambiance behind the content, never distract from it or hurt
   text contrast.

3. SCROLL-TRIGGERED REVEALS — SAFELY. Every major section BELOW the hero fades and rises into
   view the first time it enters the viewport (IntersectionObserver toggling a class that a CSS
   transition responds to — e.g. translateY(24px)/opacity:0 to translateY(0)/opacity:1), staggered
   slightly across a section's own children rather than revealing as one flat block.
   CRITICAL SAFETY RULE: the hero and anything else visible on first load must NEVER depend on
   JavaScript to become visible — give it its opacity/position final state by default (a CSS
   load-in @keyframes animation with animation-fill-mode:both is fine, since that always ends at
   full visibility even if something goes wrong). For the reveal script itself: wrap it in
   try/catch, feature-detect IntersectionObserver, and if it's unsupported or anything throws,
   immediately add the "revealed" class to every .reveal element so content is never stuck
   invisible. A generated page that ends up blank or missing content because a script silently
   failed is a failure — content must always be visible with or without JS.

4. REAL HOVER / INTERACTION DETAIL. Buttons, nav links and cards respond to hover and focus with
   more than a color swap — lift, shadow bloom, scale, gradient shift or border glow, backed by a
   smooth transition (150-300ms, ease curves, not linear).

5. REDUCED-MOTION SAFE. Under @media (prefers-reduced-motion: reduce), cut all of the above down
   to instant/no motion — but the nav (including the hamburger) must stay fully functional.

You may adapt patterns like these (write your own version, don't copy verbatim):
  /* drifting blob */
  @keyframes drift { 0%{transform:translate(0,0) scale(1)} 50%{transform:translate(4%,-6%) scale(1.08)} 100%{transform:translate(0,0) scale(1)} }
  .blob { position:absolute; border-radius:50%; filter:blur(60px); opacity:.55; animation:drift 22s ease-in-out infinite; }

  // scroll reveal
  const io = new IntersectionObserver((entries) => { entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }); }, { threshold: 0.15 });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));

  // hamburger
  const btn = document.querySelector('.nav-toggle'), menu = document.querySelector('.nav-menu');
  btn.addEventListener('click', () => { const open = menu.classList.toggle('is-open'); btn.setAttribute('aria-expanded', String(open)); });

Beyond those five required features, still make the DESIGN itself (palette, type, layout, copy,
signature element) specific to this idea's subject per the plan above — the goal is a page that
is both genuinely impressive on first load AND unmistakably built for this idea, not a reskin of
the same template with different words.

Output ONLY the final HTML document — no markdown fences, no design-plan text, no commentary
before or after. Just <!doctype html> through </html>.`;
}

// Loosely nudges each generation toward a different layout/creative archetype
// so regenerating the same idea — or generating many different ideas back to
// back — doesn't converge on the same look every time. Offered as inspiration
// only; the system prompt already tells the model to override this if the
// idea's own subject calls for something else.
const DIRECTIONS = [
  "an editorial/magazine feel — bold pull-quotes, asymmetric grid, confident big type",
  "a product-demo-forward feel — a mocked-up mini interface or preview front and center",
  "a narrative scroll — one evolving scene/visual thread that develops as you scroll",
  "a tactile, physical-world feel — organic shapes, soft depth, materials from the idea's own world",
  "a sharp technical/utility feel — dense information, monospace accents, precise grid",
  "a warm, human, story-led feel — big honest language, generous whitespace, a personal voice",
  "a glass/depth feel — layered translucent panels over the living background, soft light",
] as const;

function pickDirection(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return DIRECTIONS[Math.abs(h) % DIRECTIONS.length];
}

function isComplete(html: string): boolean {
  return /<body[\s>]/i.test(html) && /<\/html>\s*$/i.test(html) && html.length > 400;
}

/** Last-resort repair for a response that has real content but got cut off
 *  before its closing tags (token cap, a stream hiccup, etc.) — naively
 *  close out whatever's open so SOMETHING renders instead of a hard error.
 *  Only used after two real generation attempts have already failed. */
function forceClose(html: string): string {
  let out = html;
  if (!/<\/script>/i.test(out) && /<script(?![^>]*\/>)[^>]*>/i.test(out)) out += "\n</script>";
  if (!/<\/style>/i.test(out) && /<style(?![^>]*\/>)[^>]*>/i.test(out)) out += "\n</style>";
  if (!/<\/body>/i.test(out)) out += "\n</body>";
  if (!/<\/html>/i.test(out)) out += "\n</html>";
  return out;
}

async function requestLandingHTML(idea: IdeaContent, direction: string, strict: boolean): Promise<string> {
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

One possible creative direction, as inspiration only — follow it, blend it, or override it
entirely if this idea's own subject calls for something else: ${direction}.${
    strict
      ? " IMPORTANT: a previous attempt got cut off before finishing. Keep this version simpler — fewer sections, plainer CSS, no code comments — so it comfortably finishes within budget. A complete simple page beats an elaborate unfinished one."
      : ""
  }

Design and write the complete HTML page now — grounded in the specifics above, not generic
placeholder copy.`;

  const result = await callAIProxy({
    provider: "anthropic",
    model: "claude-sonnet-5",
    kind: "build",
    payload: {
      max_tokens: 16000,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: user },
      ],
    },
  });

  let html: string = result?.choices?.[0]?.message?.content ?? "";
  // Strip accidental markdown fences if the model adds them anyway.
  html = html.replace(/^```(?:html)?\n?/i, "").replace(/```$/i, "").trim();
  return html;
}

/** Generates a fresh landing page for `idea` via the shared ai-proxy pipeline
 *  (same "build" kind/metering bucket the iOS Build It flow uses), and caches
 *  it client-side. Uses Claude (claude-sonnet-5) via the edge function's
 *  streamed "anthropic" path — the model with real design/frontend taste —
 *  instead of the small fast model the rest of the app's quick text
 *  generations use; this is the one call in the app where visual/aesthetic
 *  judgment actually matters. Falls back to Groq automatically server-side
 *  if no Anthropic key is configured, so this never breaks even if that key
 *  isn't set — it just won't be Claude-quality until it is.
 *
 *  Never dead-ends on the user: a cut-off response is retried once with a
 *  "keep it simpler" instruction, and if that still comes back incomplete,
 *  a best-effort repair closes out whatever markup exists rather than
 *  showing an error — some content is always better than none. */
export async function generateLandingPage(idea: IdeaContent, ideaId: string): Promise<string> {
  // Re-rolls on every regenerate (Date.now()), not just per-idea, so hitting
  // "Regenerate" actually gets you something different, not the same layout
  // with reworded copy.
  const direction = pickDirection(`${ideaId}:${Date.now()}`);

  let html = await requestLandingHTML(idea, direction, false);
  if (!isComplete(html)) {
    html = await requestLandingHTML(idea, direction, true);
  }
  if (!isComplete(html)) {
    if (html.length > 400 && /<body[\s>]/i.test(html)) {
      html = forceClose(html);
    } else {
      throw new Error(
        "The generated page got cut off before it finished — hit Regenerate to try again.",
      );
    }
  }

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
