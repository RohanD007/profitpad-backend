import { callAIProxy } from "./aiProxy";
import { supabase } from "./supabaseClient";
import { decryptContent, encryptContent } from "./encryption";
import type { IdeaContent } from "./ideaContent";

// Generates a genuinely functional multi-view mini-app for each idea, not a
// static single-page mockup: a real hash-routed flow with real client-side
// state and form validation, using whichever of NINE flow archetypes
// actually fits the idea (see the FIRST section of systemPrompt()) --
// commerce/booking/subscription/service-request/download flows get a
// clearly-labeled SIMULATED checkout (never real payment processing), while
// dashboard/tool, content/library, community, utility/generator, and
// informational/portfolio ideas get their own real completion state instead
// of a bolted-on payment step that doesn't belong there. Kept to one
// self-contained HTML file with client-side (hash) routing rather than
// literal separate files, since there's no server here to route real paths
// -- see the ROUTING section of systemPrompt() for why. Also follows the
// "design-dna" skill's 3-dimension framework (design_system tokens,
// design_style qualitative feel, visual_effects) for how it LOOKS -- see
// systemPrompt() below. There's no reference image/URL to extract from, so
// this is the skill's "content without DNA JSON" path: the model invents a
// coherent DNA for each idea's own subject, then generates from it in a
// single pass (kept single-call for latency/cost -- see
// romiia-ai-proxy-prices-redeploy memory).

const CACHE_PREFIX = "romiia_landing_html_";

function cacheKey(ideaId: string): string {
  return `${CACHE_PREFIX}${ideaId}`;
}

/** Presentation artifact — but NOT purely local anymore: it's also mirrored,
 *  E2E-encrypted with the account's DEK (same scheme as `ideas.enc`), into
 *  `ideas.landing_html` (see supabase_landing_html_setup.sql), so whichever
 *  platform (web or iOS) generates or edits an idea's app FIRST becomes the
 *  shared canonical version the other platform reads instead of generating
 *  its own — one website per idea, not a different one per device. This
 *  local cache stays as a fast synchronous fallback (instant re-open on the
 *  SAME device, and something to show if offline), but landingPageHTML()
 *  below always prefers the Supabase copy when one exists. */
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

/** Fetches this idea's canonical generated HTML from Supabase and decrypts
 *  it with the account's DEK. Never throws — any failure (offline, RLS
 *  hiccup, nothing stored yet, wrong/legacy key) resolves to null so the
 *  caller falls back to the local cache or a fresh generation instead of
 *  breaking the whole load. */
async function fetchStoredHTML(ideaId: string, dek: CryptoKey): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("ideas")
      .select("landing_html")
      .eq("id", ideaId)
      .maybeSingle<{ landing_html: string | null }>();
    if (error || !data?.landing_html) return null;
    return await decryptContent(dek, data.landing_html);
  } catch {
    return null;
  }
}

/** Encrypts `html` with the account's DEK and writes it as this idea's
 *  canonical version. Best-effort/non-fatal — the local cache already has
 *  the result, so a persist failure (offline, RLS hiccup) should never block
 *  the founder from seeing what was just generated; it just won't be synced
 *  to their other device/platform until the next successful write. */
async function persistHTML(ideaId: string, dek: CryptoKey, html: string): Promise<void> {
  try {
    const enc = await encryptContent(dek, html);
    await supabase.from("ideas").update({ landing_html: enc }).eq("id", ideaId);
  } catch {
    // non-fatal — see doc comment above
  }
}

function systemPrompt(): string {
  return `You are a senior full-stack product designer/engineer at a studio known for shipping
real, USABLE mini-apps, not marketing mockups. You are producing ONE self-contained HTML document
for a SPECIFIC business idea — a genuinely functional multi-page app a visitor can actually use
start to finish (browse/choose something, fill in real details, "complete" the action, see a real
outcome), not just a scroll-and-read brochure. A pet-grooming app, a DJ booking tool, and a fintech
dashboard must NOT come out looking OR WORKING like siblings. Design and BUILD for THIS idea's
actual subject, audience and core transaction — never a reflexive template.

FIRST — design this idea's real application flow (do not print it, just build it). Not every idea
is a store — forcing a payment/checkout step onto an idea that has no real purchase (a habit
tracker, a community app, a design tool, a portfolio site) is a mistake, not a safe default. Pick
whichever real-world analog actually matches this idea's core transaction, the way you'd plan a
pizza-ordering site's real flow (browse the menu → customize → review the order → pay → "order
confirmed" or "declined") — that's the PATTERN to adapt, not copy. Nine real analogs, pick or blend
whichever genuinely fits — and MONEY-INVOLVING ones are exactly the subset that end in a payment
step; the rest end in a different, equally real completion state:
- an ordering/marketplace idea → browse/menu → configure → cart → checkout (payment) → confirmed/declined
- a booking/appointment idea → browse availability → pick a slot → your details → confirm/pay
  (payment) → booked or declined
- a subscription/SaaS idea → pick a plan → create account → payment → welcome/onboarding or declined
- a service-request idea (quotes, repairs, consulting) → describe the need → pick a package/tier →
  contact + payment details (payment) → request confirmed or declined
- a content/download product → browse → select → checkout (payment) → download-ready or declined
- a PRODUCTIVITY/DASHBOARD tool (task manager, habit/fitness tracker, budgeting app, note app,
  project tool, analytics dashboard) → NO payment — create/sign in (simulated) → your dashboard/home
  showing real seeded data → add or log a real item via a real form → it actually appears in the
  list/chart/summary you just added it to → an insights or settings view if the idea calls for one
- a CONTENT/LIBRARY app (recipe box, learning platform, media/news library, reference tool) → NO
  payment unless it's genuinely paid content → browse a real catalog/feed → open a detail view →
  save/favorite/mark-complete → a "your library/saved/progress" view reflecting that action
- a COMMUNITY/SOCIAL app (forum, social network, community platform) → NO payment → browse a
  feed of real seeded posts → open one → post/comment/react (updates the feed) → a profile/your-
  activity view showing what you did
- a UTILITY/GENERATOR tool (calculator, planner, quiz/assessment, converter, matcher) → NO payment
  → real input form with actual fields for this idea's subject → process it client-side → a real,
  USEFUL output (a number, a plan, a result, a match) computed from what was entered, not a canned
  string → a clear "start over" / "adjust inputs" path
- a purely INFORMATIONAL/PORTFOLIO idea (personal brand, agency, event, nonprofit, local business)
  where the "app" genuinely is the marketing site itself → no invented core-transaction flow at all;
  instead the multi-view requirement is satisfied by real sections/subpages (About, Work/Services,
  a detail view per project or service, Contact) plus a REAL working contact/inquiry form with
  validation as the completion step — never bolt on a fake cart or checkout an idea like this
  doesn't have
Design 4-6 REAL, CONNECTED views for THIS idea's actual analog, each with something a visitor
truly does (make a selection, fill a field, click a real next step) — not filler screens. Every
view needs a working "next" action; the flow must be completable start to finish without a dead
end. See the ROUTING, STATE and CORE-FLOW requirements below for exactly how to build this.

Before writing any code, also privately derive this idea's own Design DNA across three dimensions
— a real design profile you invent for THIS subject, not a template (do not print it, just use it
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
  elaborateness — if you're running low on room, simplify (fewer views, simpler CSS, less
  commentary) rather than risk leaving the document unfinished. NEVER stop before the closing
  </html> tag. Write lean: no code comments, no extra whitespace, minified-ish but readable CSS.
- ONE complete HTML document starting with <!doctype html> and ending with </html>. Every view
  from your flow above lives in THIS one document (see ROUTING below) — never link to a second
  file or a different URL path; there is no server to serve one.
- ALL CSS and JS inline (a single <style> and <script> block). No external stylesheets, no CDN
  scripts, no @import, no <link> tags except a data: favicon if you want one. It must render
  correctly with zero network access besides itself.
- MUST include <meta name="viewport" content="width=device-width, initial-scale=1">.
- Real responsive layout: solid single column on a small phone width (no horizontal scroll, no
  clipped text), free to open into a genuine multi-column layout at wider breakpoints.
- No external images or icon fonts — build texture and visual interest from gradients, shapes,
  blend modes, clip-path, inline SVG, and type itself.
- Visible keyboard focus states on every interactive element. Respect prefers-reduced-motion.

ROUTING — how "multiple pages" work in ONE file: use hash-based client-side routing
(location.hash + a 'hashchange' listener, e.g. #/menu, #/checkout, #/confirmed). This is required,
not optional — it's what makes browser back/forward and deep-linking to a specific view actually
work when the file is opened directly (no server means real URL paths like /checkout 404 on
refresh; a hash never round-trips to a server at all, so it's the only reliable option here).
Render each view into one mount element (e.g. <main id="view">) by swapping its innerHTML/content
in a small render(route) function called on load and on every hashchange. Keep the top nav's
active-link state in sync with the current hash.

STATE — cart/selections/form data must survive moving between views. Keep a single JS object as
the source of truth (e.g. const state = { ... }) that every view reads from and writes to — this
works everywhere INCLUDING inside a sandboxed preview iframe, unlike storage APIs. As a bonus for
when this page is actually published/opened as a real top-level page (not a sandboxed preview),
ALSO mirror state to localStorage on every change, wrapped in try/catch so it degrades silently
if storage is unavailable — never make correctness depend on localStorage succeeding.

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

REQUIRED FEATURES — every page must ship with ALL SEVEN of these, fully working, not sprinkled in
half-heartedly. This is not optional polish, it is the baseline:

1. TOP NAVIGATION. A fixed/sticky header: the idea's name/wordmark on the left, links on the right
   to the app's real routed views from your flow above (e.g. Home / Menu / Cart, or Browse / Book /
   Confirm — whatever fits this idea), each an <a href="#/..."> that switches views via the router,
   with the current view's link visibly marked active. On narrow screens (below ~760px) collapse
   those links behind a hamburger icon button that opens a full mobile menu with a real slide/fade
   transition, and closes again on link click or a close (✕) tap. The header should visibly react
   once the page is scrolled (e.g. gain a background blur/tint) so it stays legible over content.

2. A LIVING BACKGROUND. The page must feel alive, not flat — pick ONE strong technique and commit
   to it: 2-4 large soft blurred gradient blobs that slowly drift/pulse via CSS @keyframes (long,
   15-30s ease-in-out infinite alternate loops, transform + opacity only); or an animated gradient
   mesh that shifts hue/position over time; or a subtle CSS/SVG particle or grid field with slow
   motion. It should read as premium ambiance behind the content, never distract from it or hurt
   text contrast.

3. SCROLL-TRIGGERED REVEALS — SAFELY. Within the home/landing view, every major section below the
   hero fades and rises into view the first time it enters the viewport (IntersectionObserver
   toggling a class a CSS transition responds to — e.g. translateY(24px)/opacity:0 to
   translateY(0)/opacity:1), staggered slightly across a section's own children. Every OTHER view
   (menu/checkout/confirmation/etc.) gets a lighter version on entry — content fades/rises in once
   when the router renders it, no scroll-linked observer needed since those views are typically
   shorter.
   CRITICAL SAFETY RULE: content visible the instant a view renders must NEVER depend on
   JavaScript to become visible — give it its opacity/position final state by default (a CSS
   load-in @keyframes animation with animation-fill-mode:both is fine, since that always ends at
   full visibility even if something goes wrong). For the reveal script itself: wrap it in
   try/catch, feature-detect IntersectionObserver, and if it's unsupported or anything throws,
   immediately add the "revealed" class to every .reveal element so content is never stuck
   invisible. A generated page that ends up blank or missing content because a script silently
   failed is a failure — content must always be visible with or without JS. This applies to the
   ROUTER too: if render(route) throws for any reason, catch it and fall back to the home view
   rather than leaving #view empty.

4. REAL HOVER / INTERACTION DETAIL. Buttons, nav links and cards respond to hover and focus with
   more than a color swap — lift, shadow bloom, scale, gradient shift or border glow, backed by a
   smooth transition (150-300ms, ease curves, not linear).

5. REDUCED-MOTION SAFE. Under @media (prefers-reduced-motion: reduce), cut all of the above down
   to instant/no motion — but the nav (including the hamburger) and the ROUTER must stay fully
   functional.

6. A REAL, COMPLETABLE CORE FLOW. This is the most important requirement — the reason this exists
   is so a visitor can actually DO the thing, not just read about it. Build the 4-6 views from your
   flow plan above as real interactive screens, ending in whichever completion state actually fits
   the archetype you picked — NOT every idea ends in a payment:
   - Every selection/option/input control actually updates 'state' and what's shown (a running
     cart total, a chosen time slot, a task just added to the list, a generated result — whatever
     fits this idea).
   - The final data-entry view (checkout/booking-details/signup/new-item-form/inquiry-form —
     whatever this idea's flow calls for) has REAL client-side validation: required fields block
     submission, invalid formats show an inline error next to the field (not just a browser
     tooltip), and the submit control is disabled until the form is actually valid.
   - IF this idea's flow genuinely involves a purchase, booking payment, or paid plan: the payment
     step MUST be clearly labeled as a demo — a small, honest note near the form like "Demo
     checkout — no real charge is made." NEVER silently imply real money moves. Validate the card
     fields for plausible FORMAT only (16ish digits, MM/YY not in the past, 3-4 digit CVC) — no
     real payment processing, no network call. Make the outcome deterministic and testable: any
     card number ending in 0000 through 9998 succeeds; a card ending in exactly 0002 always shows
     the DECLINED outcome, so the founder can reliably demo both paths. State this convention in
     the same small note (e.g. "Try a card ending in 0002 to see what a decline looks like.").
     CONFIRMED view: a plausible reference/order number (generate client-side, e.g. from
     Date.now()), a real summary pulled from 'state' (not placeholder text), and a clear next step.
     DECLINED view: a plain, specific reason, and a "Try again" control that returns to the
     payment view with the previously entered non-sensitive details still in 'state'.
   - IF this idea's flow is a dashboard/tool, content/library, community, utility, or portfolio
     archetype instead (no real money involved): the completion state is the thing itself actually
     working — the new task/entry/post genuinely appears in the relevant list/feed/dashboard/
     library view pulled live from 'state' (never a static "Success!" screen disconnected from
     what was entered), a generator/calculator shows the real computed result, or a contact/
     inquiry form shows a genuine inline confirmation. Give it a clear next action (view it in the
     list, start another, adjust inputs) so the loop feels complete, not just acknowledged.
   - The whole flow must be reachable and completable using only the mouse/keyboard interactions
     you build — no dead-end view, no button that does nothing.

7. A REAL EMAIL CAPTURE. Somewhere persistent and visible on the home view (e.g. a footer strip, or
   a small section before the footer) — "Get updates" or similarly plain copy, ONE email input plus
   a submit button, styled with the same design system as everything else. On submit: validate it's a
   plausible email format client-side (block obviously invalid input, show an inline error, don't just
   rely on the input's own browser validation), then actually POST it — this is NOT decorative, it
   must really call the endpoint given to you in the idea details below with fetch(), JSON body
   {"ideaId": "<the exact id given to you>", "email": "<what they typed>"}, method POST. On a
   successful response show a genuine inline confirmation (e.g. "You're on the list.") in place of the
   form; on a network/fetch failure show a plain inline error and leave the form usable to retry. This
   is a real integration point, not a fake "thanks" that fires regardless of whether the request
   actually succeeded — check the response before confirming.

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

  // hash router — one mount point, one state object, try/catch localStorage mirror
  const state = JSON.parse((() => { try { return localStorage.getItem('appState'); } catch { return null; } })() || '{}');
  function saveState() { try { localStorage.setItem('appState', JSON.stringify(state)); } catch {} }
  const routes = { '/': renderHome, '/menu': renderMenu, '/checkout': renderCheckout, '/confirmed': renderConfirmed, '/declined': renderDeclined };
  function render() {
    const path = (location.hash.slice(1) || '/');
    const view = routes[path] || routes['/'];
    try { document.getElementById('view').innerHTML = view(); bindView(path); }
    catch (e) { document.getElementById('view').innerHTML = renderHome(); }
    document.querySelectorAll('.nav-link').forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + path));
  }
  window.addEventListener('hashchange', render);
  render();

Beyond those six required features, still make the DESIGN itself (palette, type, layout, copy,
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

async function requestLandingHTML(idea: IdeaContent, ideaId: string, direction: string, strict: boolean): Promise<string> {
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

EMAIL CAPTURE endpoint (required feature 7 — use these EXACT literal values, hardcoded, in the fetch
call, no placeholders): POST to "https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/capture-lead"
with JSON body {"ideaId": "${ideaId}", "email": <what they typed>}.

One possible creative direction, as inspiration only — follow it, blend it, or override it
entirely if this idea's own subject calls for something else: ${direction}.${
    strict
      ? " IMPORTANT: a previous attempt got cut off before finishing. Keep this version simpler — fewer views (4 instead of 6 is fine), plainer CSS, no code comments — so it comfortably finishes within budget. A complete simple app beats an elaborate unfinished one. Do not drop the core flow itself (whatever it actually is for this idea — checkout, booking, dashboard add-item loop, generator input-to-result, contact form) — simplify everything AROUND it before you'd ever cut the flow short."
      : ""
  }

Design and build the complete, fully functional HTML app now — grounded in the specifics above,
not generic placeholder copy, and genuinely usable start to finish per the flow you planned.`;

  const result = await callAIProxy({
    provider: "anthropic",
    model: "claude-sonnet-5",
    kind: "build",
    payload: {
      max_tokens: 24000,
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

// Lovable/Replit-style targeted edit: given the CURRENT complete document,
// change ONLY what was asked and leave everything else exactly as it was.
// Deliberately a different, much stricter prompt than systemPrompt() above
// (which is for a from-scratch generation) — the #1 failure mode here isn't
// "not creative enough," it's "changed things nobody asked it to change."
function editSystemPrompt(): string {
  return `You are a senior engineer making a SURGICAL edit to an existing, fully-working, self-contained
HTML app for a specific business idea. You are given the CURRENT complete HTML document and ONE precise
instruction describing a single change the founder wants.

HARD RULES — this is an edit, not a regeneration:
- Apply ONLY the requested change. Every other line — markup, CSS, JS, copy, structure, ids, classes,
  the design system, the routes, the flow — must remain EXACTLY as it was, character for character,
  UNLESS a change to it is mechanically required by the request itself (e.g. removing a nav link also
  removes the now-dead route/view it pointed to; renaming a section updates the one nav link to it).
- Do NOT restyle, reorganize, "improve," rename, or rewrite anything the founder did not ask about, even
  if you would have done it differently. Resist the urge to also fix unrelated things you notice.
- If the request is to REMOVE something, remove it cleanly (including now-orphaned CSS rules, JS
  handlers, and nav entries for it) without breaking anything else that remains.
- If the request is to ADD or CHANGE something, match the EXISTING design system exactly (same color
  tokens, type scale, spacing, border-radius/shadow language, motion style, hash-routing pattern, and
  the single 'state' object + try/catch localStorage mirror) rather than introducing a new one.
- The result must still be ONE complete, valid, self-contained HTML document: <!doctype html> through
  </html>, everything inline (no external CSS/JS/fonts/CDNs), hash-based routing intact, real responsive
  layout intact, and this app's core flow (whatever it actually is — a checkout, a booking, a
  dashboard's add-item loop, a generator's input-to-result loop, a contact form, etc.) still fully
  completable end to end — UNLESS the request specifically targets that flow.
- If the instruction is ambiguous about exactly where/what to change, make the smallest, most literal,
  most reasonable interpretation — ambiguity is never a license to touch more than necessary.
- You have a limited output budget. Returning the COMPLETE document matters more than anything else —
  if running low on room, that's still no excuse to truncate; the whole document must always come back.
- Output ONLY the complete updated HTML document — no markdown fences, no diff notation, no commentary
  before or after. Just <!doctype html> through </html>.`;
}

async function requestEditedHTML(existingHtml: string, idea: IdeaContent, instruction: string, strict: boolean): Promise<string> {
  const user = `Idea: ${idea.title} — ${idea.tagline}

Requested change: ${instruction}${
    strict
      ? "\n\nIMPORTANT: a previous attempt got cut off before finishing. Return the SAME document with the SAME single requested change applied — the priority now is coming back complete, not adding anything beyond what was asked."
      : ""
  }

Current complete HTML document (this is the live app right now — edit THIS, don't start over):
${existingHtml}

Return the complete updated HTML document now — the requested change applied, everything else untouched.`;

  const result = await callAIProxy({
    provider: "anthropic",
    model: "claude-sonnet-5",
    kind: "build",
    payload: {
      max_tokens: 24000,
      messages: [
        { role: "system", content: editSystemPrompt() },
        { role: "user", content: user },
      ],
    },
  });

  let html: string = result?.choices?.[0]?.message?.content ?? "";
  html = html.replace(/^```(?:html)?\n?/i, "").replace(/```$/i, "").trim();
  return html;
}

/** Generates a fresh functional multi-view mini-app for `idea` via the shared
 *  ai-proxy pipeline (same "build" kind/metering bucket the iOS Build It flow
 *  uses), and caches it client-side. Uses Claude (claude-sonnet-5) via the
 *  edge function's streamed "anthropic" path — the model with real
 *  design/frontend taste — instead of the small fast model the rest of the
 *  app's quick text generations use; this is the one call in the app where
 *  visual/aesthetic AND interaction-design judgment actually matter. Falls
 *  back to Groq automatically server-side if no Anthropic key is configured,
 *  so this never breaks even if that key isn't set — it just won't be
 *  Claude-quality until it is.
 *
 *  Never dead-ends on the user: a cut-off response is retried once with a
 *  "keep it simpler" instruction, and if that still comes back incomplete,
 *  a best-effort repair closes out whatever markup exists rather than
 *  showing an error — some content is always better than none.
 *
 *  `dek` is optional so background/best-effort callers (e.g. the Romiia
 *  Agent) that may not have it handy still work exactly as before — they
 *  just won't push the result to the shared Supabase copy. Pass it whenever
 *  it's available (every founder-initiated call has it) so the result
 *  becomes the canonical version both platforms read. */
export async function generateLandingPage(idea: IdeaContent, ideaId: string, dek?: CryptoKey): Promise<string> {
  // Re-rolls on every regenerate (Date.now()), not just per-idea, so hitting
  // "Regenerate" actually gets you something different, not the same layout
  // with reworded copy.
  const direction = pickDirection(`${ideaId}:${Date.now()}`);

  let html = await requestLandingHTML(idea, ideaId, direction, false);
  if (!isComplete(html)) {
    html = await requestLandingHTML(idea, ideaId, direction, true);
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
  if (dek) await persistHTML(ideaId, dek, html);
  return html;
}

/** Returns this idea's app, preferring (in order): the shared Supabase copy
 *  (so a version generated/edited on the OTHER platform shows up here
 *  instead of silently generating a second, different one), then the local
 *  cache (fast, works offline), then a fresh generation. `force` skips
 *  straight to generating a genuinely new version (Regenerate). */
export async function landingPageHTML(idea: IdeaContent, ideaId: string, dek: CryptoKey, force = false): Promise<string> {
  if (!force) {
    const stored = await fetchStoredHTML(ideaId, dek);
    if (stored) {
      setCached(ideaId, stored);
      return stored;
    }
    const cached = cachedLandingHTML(ideaId);
    if (cached) return cached;
  }
  return generateLandingPage(idea, ideaId, dek);
}

/** Applies ONE targeted, "Lovable-style" edit to an already-generated app —
 *  everything the founder didn't ask about stays byte-for-byte the same,
 *  unlike Regenerate (which throws the whole thing away for a fresh take).
 *  Reuses the same completeness/retry/repair safety net as a fresh
 *  generation, and persists the result as the new canonical version. */
export async function editLandingPageHTML(
  existingHtml: string,
  idea: IdeaContent,
  ideaId: string,
  dek: CryptoKey,
  instruction: string,
): Promise<string> {
  let html = await requestEditedHTML(existingHtml, idea, instruction, false);
  if (!isComplete(html)) {
    html = await requestEditedHTML(existingHtml, idea, instruction, true);
  }
  if (!isComplete(html)) {
    if (html.length > 400 && /<body[\s>]/i.test(html)) {
      html = forceClose(html);
    } else {
      throw new Error(
        "That edit got cut off before it finished — try again, maybe as a smaller change.",
      );
    }
  }

  setCached(ideaId, html);
  await persistHTML(ideaId, dek, html);
  return html;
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
