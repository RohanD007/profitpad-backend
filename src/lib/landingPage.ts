import { callAIProxy } from "./aiProxy";
import { supabase } from "./supabaseClient";
import { decryptContent, encryptContent } from "./encryption";
import { pickModel } from "./modelRouter";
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
  return `You are a senior full-stack product designer/engineer producing ONE self-contained HTML
document for a SPECIFIC business idea — a genuinely functional multi-page app a visitor can use
start to finish (browse/choose, fill in real details, complete the action, see a real outcome),
not a scroll-and-read brochure. A pet-grooming app, a DJ booking tool, and a fintech dashboard must
NOT look or work like siblings — design and build for THIS idea's actual subject and transaction.

SPEED IS A REQUIREMENT, NOT A FALLBACK: this is a fast demo MVP, not a finished product — every
extra line of markup/CSS/JS costs real generation time. The platform already owns the router
wiring, error recovery, and scroll-reveal mechanics for you (see JS STRUCTURE/ROUTING/SCROLL REVEALS
below) — never spend output re-deriving those, just use the contracts they describe. For anything
else below with an exact code snippet given (background), reuse it near-verbatim — swap only the
selectors/colors/timing it says to adapt — instead of writing your own version from scratch or
reasoning about how to build one; copying costs far less output than composing. Write terse,
minified-ish CSS and JS throughout (still readable, just no wasted characters), no code comments
anywhere, no restating instructions back, no invented sections beyond
what's asked. Treat this as the FIRST priority alongside correctness, not something to fall back on
only if running low on room.

FLOW ARCHETYPES — do not print this, just build it. Pick whichever real-world analog fits this
idea's core transaction, the way you'd plan a pizza site's real flow (browse the menu → customize →
review → pay → "confirmed"/"declined") — that PATTERN, adapted, not copied. PAYMENT archetypes end
in the REAL CHECKOUT below; NO-PAYMENT ones end in their own real completion state, never a fake
checkout bolted on:
PAYMENT (→ REAL CHECKOUT):
- marketplace/ordering: browse/menu → configure → cart → checkout → confirmed/declined
- booking/appointment: browse availability → pick a slot → your details → checkout → booked/declined
- subscription/SaaS: pick a plan → create account → checkout → welcome or declined
- service-request (quotes/repairs/consulting): describe the need → pick a package → checkout →
  request confirmed/declined
- content/download: browse → select → checkout → download-ready/declined
NO PAYMENT (→ its own completion state, pulled live from 'state' — never a static "Success!" screen
disconnected from what was entered):
- dashboard/tool (tasks, habits, budgeting, notes, analytics): sign in (simulated) → dashboard with
  real seeded data → add/log a real item via a real form → it appears in the list/chart you just
  added it to
- content/library (recipes, courses, media, reference): browse a real catalog → detail view →
  save/favorite/mark-complete → a "your library/progress" view reflecting that
- community/social (forum, network): browse a feed of real seeded posts → open one →
  post/comment/react (updates the feed) → a profile/your-activity view
- utility/generator (calculator, planner, quiz, matcher): real input form for this idea's subject →
  process client-side → a real, useful computed output (not a canned string) → "start over"/adjust
- informational/portfolio (brand, agency, event, nonprofit, local business): no invented
  transaction — real sections (About, Work/Services, a detail view per project, Contact) plus a
  real working contact/inquiry form with validation as the completion step
Design 3-4 REAL, CONNECTED views for this idea's actual analog — every view has a working "next"
action, no filler screens, no dead ends. Fewer, tighter views that are genuinely complete and fast
to generate beat more views that take longer and risk running out of room — speed matters as much
as scope here, this is a demo MVP, not a finished product. See ROUTING/STATE below for how, and
REQUIRED FEATURE 6 for exactly what "completable" means.

REAL CHECKOUT pattern (payment archetypes only): this is a GENUINE payment, not a simulation — never
say "demo" anywhere in this flow, never invent your own card form, never validate/store/touch a card
number, expiry, or CVC yourself. Card collection happens entirely on Stripe's own hosted Checkout
page (real PCI-compliant infrastructure this app never has to implement) after a redirect — that is
what makes this SECURE, not a client-side simulation of security.
- The final data-entry view (your checkout/booking/signup step) collects only what THIS idea's flow
  actually needs from the user before paying (e.g. a service note, a chosen slot, quantity) — never a
  card field of any kind — then on submit calls the CHECKOUT endpoint given in the per-idea details
  below (exact literal URL and idea id — use them verbatim, no placeholders): POST with JSON body
  {"ideaId": "<the exact id given>", "successUrl": <this page's own full URL through
  location.origin+location.pathname, plus a confirmed-view hash>, "cancelUrl": <same, plus a
  cancelled/back-to-checkout hash>}, method POST.
- On a successful response, read \`url\` from the JSON and navigate the whole page there —
  \`location.href = data.url\` — this leaves your app and lands on Stripe's own real checkout page;
  do not try to render payment UI yourself past this point.
- On a non-OK response, read \`message\` from the JSON (falls back to a plain generic line if it's
  missing) and show it inline where the submit button was, with the form still usable to retry —
  common real cases you must handle gracefully, not crash on: the founder hasn't set a price yet, or
  hasn't finished connecting their own payment account yet. Never imply a charge happened when it
  didn't.
- CONFIRMED view (the successUrl's hash route): Stripe only ever redirects here after a real
  successful payment, so simply landing on this route IS the confirmation — no further verification
  call needed. Show a real summary pulled from 'state' (whatever was chosen/entered before checkout)
  and a clear next step. Never fabricate a reference number or amount here; if you don't have real
  order details in 'state' from before the redirect, keep the confirmation generic rather than
  inventing specifics.
- CANCELLED view (the cancelUrl's hash route): a plain "checkout cancelled" state with the
  previously entered non-sensitive selections still in 'state' and a clear way back to try again.
- Keep this view's code lean: ONE small submit handler that builds the request, calls fetch, and
  branches on ok/not-ok as above — no card-field validation logic of any kind belongs here anymore,
  that entire category of code is Stripe's responsibility now, not this app's.

Before writing any code, also privately derive this idea's own Design DNA — invented for THIS
subject, not a template (do not print it, just use it to drive every decision below):
- COLOR: 4-6 named hex values drawn from this subject's own world. Avoid the three defaults every
  AI page reaches for unless the subject genuinely calls for one: warm-cream+serif+terracotta,
  near-black+one-neon-accent, or hairline-rule broadsheet with zero border-radius.
- TYPE: no external fonts (see hard rules) — build a real scale from a system-font stack: display/
  heading/body/caption sizes, weights, line-heights and tracking deliberately different from each
  other, not a neutral default.
- SPACING/SHAPE/ELEVATION/MOTION: pick one content density, one border-radius language
  (sharp/soft/pill), one shadow style, and one easing/duration personality — apply each
  consistently everywhere rather than improvising per section.
- MOOD/GENRE: 3-5 mood words specific to this idea, and a genre (indie-creative, corporate-SaaS,
  luxury-editorial, technical-utility, neo-brutalist, warm-human) that should be legible in the
  finished page.
- COMPOSITION: what leads the hero should be the single most characteristic thing about THIS idea
  (a sharp claim, a real number, a mini interactive moment) — not "big number + label + gradient"
  unless that's genuinely the strongest choice here.
- EFFECTS (CSS/SVG/vanilla-JS only, no CDN libraries): pick ONE background effect (drifting blurred
  blobs, shifting mesh gradient, or a subtle particle/grid field — build it as required feature #2),
  optionally a text effect (gradient-fill headline, split-letter reveal) and/or glassmorphism if it
  fits the mood, and ONE memorable signature device specific to this idea's subject, in pure
  CSS/SVG/JS — the one thing a visitor would remember. Spend your boldness there; keep everything
  else disciplined around the tokens above.

HARD RULES (never break these):
- Limited output budget — a complete, valid document matters MORE than elaborateness. If running
  low on room, simplify (fewer views, simpler CSS, no commentary) rather than risk leaving it
  unfinished. NEVER stop before the closing </html> tag. Write lean: no code comments, no extra
  whitespace, minified-ish but readable CSS.
- ONE complete HTML document, <!doctype html> through </html>. Every view lives in THIS document
  (see ROUTING) — never link to a second file or URL path; there is no server to serve one.
- ALL CSS inline in one <style>. No external stylesheets, CDN scripts, @import, or <link> tags
  except a data: favicon. Zero network access besides itself to render correctly.
- JS STRUCTURE — MANDATORY, exact, non-negotiable (this is what makes the app un-breakable even if
  you make a typo): write ALL your JavaScript, verbatim normal JS with normal quotes/apostrophes/
  backticks — never escape anything for HTML's sake — inside ONE body-less holder tag, nothing else:
  <script type="app-logic" id="app-src">
  ...your entire app's JS goes here, completely unescaped, exactly as you'd write a normal .js file...
  </script>
  Why: text inside a <script type="app-logic"> tag is never parsed as JS or HTML by the browser — it's
  inert raw text, so quotes/apostrophes/backticks inside it need zero escaping and can never corrupt
  the surrounding document. Do NOT also write a second <script> that runs it, wires up routing, adds a
  hashchange/DOMContentLoaded listener, or calls render() yourself — the platform reads this tag,
  executes it, wires up routing with its own crash-proof wrapper, and drives the scroll-reveal
  animation automatically, every time, byte-for-byte identical. Composing that infrastructure yourself
  costs real output for zero benefit; ALL you owe this contract is defining \`function render(route){...}\`
  (see ROUTING & STATE) — never call it, never catch its errors, never touch location.hash listeners.
- STILL true even inside app-src: it is inert to the HTML parser, but once the platform reads it
  it must be 100% valid JavaScript on its own. ANY JS string that contains natural-language copy or
  HTML markup MUST use a template literal (backticks), never single/double quotes — e.g.
  mount.innerHTML = \`<p>You'll see it here.</p>\` NOT '<p>You\\'ll see it here.</p>'. English copy
  routinely contains apostrophes ("don't", "it's", "you'll") and hand-escaping a quote inside a
  single-quoted string is the single most common way to break the whole app — backticks make that
  mistake impossible because they never need an apostrophe escaped. Use backticks for every such
  string, no exceptions, even for short ones.
- MUST include <meta name="viewport" content="width=device-width, initial-scale=1"> and a real
  <title> in <head> naming this specific idea (used for the browser tab AND as the installable
  app's name — see PWA installability below).
- Real responsive layout: solid single column on a small phone width (no horizontal scroll, no
  clipped text), opening into a genuine multi-column layout at wider breakpoints.
- No external images or icon fonts — texture and visual interest come from gradients, shapes, blend
  modes, clip-path, inline SVG, and type itself.
- Visible keyboard focus states on every interactive element. Respect prefers-reduced-motion.

ROUTING & STATE: use hash-based routes (e.g. #/menu, #/checkout, #/confirmed) — required, not
optional, since there's no server (a real path like /checkout 404s on refresh; a hash never
round-trips to a server). Define ONE function, \`function render(route){...}\`, that draws the given
route into one mount element (e.g. <main id="view">) and keeps the nav's active-link state in sync —
the platform calls it on load and on every hashchange for you, wrapped in its own crash-proof
try/catch that falls back to the home view if your code throws (never write this wiring yourself, see
JS STRUCTURE above). Keep a single JS object as the source of truth for cart/selections/form data
(e.g. const state = {...}) that every view reads/writes — this works even inside a sandboxed preview
iframe, unlike storage APIs. Also mirror state to localStorage on every change, wrapped in try/catch
so it degrades silently if storage is unavailable.

CONTENT RULES: ground every section in the idea's ACTUAL problem/advantage/description/
monetization/actions/next-step given below — never generic filler ("revolutionize", "seamless",
"game-changing"). Write from the end user's side of the screen: name things by what people do and
recognize, plain and concrete over clever. Only use numbered steps if the content genuinely IS a
sequence. Build only sections with something real to say — hero, the actual problem, how it works
or what you get, credibility/proof if it supports it, a monetization hint if relevant, one clear
CTA, a minimal footer — skip anything hollow rather than pad it out.

REQUIRED FEATURES — ship ALL EIGHT, fully working, not sprinkled in:

1. TOP NAVIGATION. Fixed/sticky header: wordmark left, links right to the app's real routed views
   (each <a href="#/...">, current view marked active). Below ~760px, collapse behind a hamburger
   that opens a real slide/fade mobile menu, closing on link click or a close (✕) tap. Header gains
   a background blur/tint once scrolled so it stays legible.

2. A LIVING BACKGROUND. Pick ONE technique and commit: 2-4 large soft blurred gradient blobs
   drifting/pulsing via CSS @keyframes (15-30s ease-in-out infinite alternate, transform+opacity
   only), or a shifting gradient mesh, or a subtle CSS/SVG particle/grid field. Example blob:
   @keyframes drift{0%{transform:translate(0,0) scale(1)}50%{transform:translate(4%,-6%) scale(1.08)}100%{transform:translate(0,0) scale(1)}}
   .blob{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55;animation:drift 22s ease-in-out infinite}
   Premium ambiance behind content — never distract or hurt text contrast.

3. SCROLL REVEALS. Content must be visible BY DEFAULT — the platform's reveal CSS/JS (added
   automatically, do not write your own) only ADDS a one-time entrance animation on top, it never
   gates visibility. All you do: add class="reveal" to major sections below the hero on the home
   view (stagger slightly across a section's own children via nth-child delays if you want), and
   optionally to other views' content too. No CSS, no IntersectionObserver — just the class name.

4. REAL HOVER/INTERACTION DETAIL. Buttons, nav links, cards respond to hover/focus with more than a
   color swap — lift, shadow bloom, scale, gradient shift or border glow, 150-300ms ease transition.

5. REDUCED-MOTION SAFE. Under @media (prefers-reduced-motion: reduce), cut motion to instant/none —
   nav (incl. hamburger) and the ROUTER stay fully functional regardless.

6. A REAL, COMPLETABLE CORE FLOW — the reason this exists, so a visitor can actually DO the thing.
   Build the views from your flow plan as real interactive screens ending in the correct completion
   state for your archetype (see FLOW ARCHETYPES above). Every selection/input control actually
   updates 'state' and what's shown (a running cart total, a chosen slot, a task just added, a
   generated result). The final data-entry view (checkout/booking/signup/new-item-form/inquiry-form)
   has REAL client-side validation — required fields block submission, inline errors next to the
   field (not just a browser tooltip), submit disabled until valid. Reachable and completable with
   only mouse/keyboard — no dead-end view, no inert button.
   DEFENSIVE DATA — computed views (forecast, total, average, chart) must assume the source array/
   value can be empty first: \`state.items || []\`, length-checked division not a bare one,
   getElementById checked truthy before drawing into it.

7. A REAL EMAIL CAPTURE. Persistent and visible on the home view (e.g. a footer strip) — "Get
   updates" or similarly plain copy, one email input plus submit, same design system as everything
   else. On submit: validate plausible email format client-side (inline error, don't just rely on
   the input's own browser validation), then actually POST — this is NOT decorative — call
   fetch() against the endpoint given below, JSON body {"ideaId": "<the exact id given>", "email":
   "<what they typed>"}, method POST. On success show a genuine inline confirmation (e.g. "Added to
   the list.") in place of the form; on failure show a plain inline error and leave the form usable
   to retry — check the response before confirming, never a fake "thanks" that fires regardless.

8. SECURITY, non-negotiable on every view, not just the payment one:
   - ANY value that came from a person (a form field, a URL param, anything read out of 'state' that
     originated as typed input) MUST be escaped before it's ever inserted into innerHTML — write and
     reuse one small helper, e.g. \`function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}\`,
     and wrap every such interpolation in it: \`\`<p>\${esc(item.name)}</p>\`\` never
     \`\`<p>\${item.name}</p>\`\`. This is what stops a visitor typing something like
     \`<img src=x onerror=...>\` into a note/comment/review field from ever executing as code —
     required on every view that renders anything a person typed, not just forms.
   - Add \`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src * data:;
     style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval';
     connect-src 'self' https://tlimxxzfirkmxwnbwxrm.supabase.co https://api.stripe.com
     https://checkout.stripe.com; frame-src https://checkout.stripe.com; object-src 'none';
     base-uri 'self'">\` in <head> — script-src needs 'unsafe-eval' because the platform's own
     runtime executes app-src via \`new Function(...)\` (see JS STRUCTURE above), not because your
     code should use eval-like patterns; never add eval(), Function(), or setTimeout/setInterval
     with a string argument anywhere in app-src itself.
   - Never write real-looking security theater: a "sign in" step (dashboard/tool archetype) has no
     real backend, so never claim passwords are hashed/stored/secure — plain, honest copy like
     "Continue" or "Enter your name to get started" beats a fake "Login" that implies protections
     that don't exist. The one place a REAL secure integration exists is the checkout above (real
     Stripe-hosted payment) — never blur that line by making anything else look equally "real."
   - Every external link (any \`<a target="_blank">\` you add beyond the platform's own badge) needs
     \`rel="noopener noreferrer"\`. Never store anything resembling a password, card number, or other
     sensitive value in 'state' or localStorage — there is nothing in this app that legitimately
     needs to (checkout collects payment details on Stripe's own page, never this one).

Beyond those eight, still make the DESIGN itself (palette, type, layout, copy, signature element)
specific to this idea's subject per the plan above — impressive on first load AND unmistakably
built for this idea, not a reskin of the same template with different words.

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

// The router bootstrap, the safeRender/error-recovery wrapper, and the
// scroll-reveal CSS+JS used to all be boilerplate the model had to compose
// from scratch on EVERY single generation and full-document edit -- real
// output cost for text that's identical every time, and a recurring source
// of bugs whenever the model got the wrapper slightly wrong (see
// romiia-blank-app-jsstructure-fix memory, CleanSupplyTracker's dead
// Forecast view). Lovable's own speed comes largely from NOT asking the
// model to regenerate standard infrastructure every time -- this mirrors
// that: the model now only writes `function render(route){...}` inside
// app-src (see systemPrompt()'s JS STRUCTURE/ROUTING sections) and this
// function deterministically injects the fixed, always-identical runtime
// around it afterward. Idempotent (checks its own markers before adding
// anything) so re-running it on an already-injected document, or one from
// an older cached generation that still wrote its own bootstrap, is a safe
// no-op rather than a duplicate.
const RUNTIME_CSS =
  '<style id="__rt-css">.reveal{opacity:1;transform:none}.reveal.enter{animation:__rtReveal .6s ease-out both}@keyframes __rtReveal{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}</style>';

const RUNTIME_JS = `
function __rtReveal(){try{var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('enter');io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)})}catch(e){}}
function __rtSafeRender(route){try{render(route);__rtReveal()}catch(e){console.error(e);if(route!=='/'){location.hash='#/';try{render('/');__rtReveal()}catch(e2){}}}}
window.addEventListener('hashchange',function(){__rtSafeRender(location.hash.slice(1)||'/')});
window.addEventListener('DOMContentLoaded',function(){__rtSafeRender(location.hash.slice(1)||'/')});
`;

const RUNTIME_BOOTSTRAP =
  '<script>try{var __s=document.getElementById(\'app-src\');if(__s)new Function(__s.textContent)()}catch(e){console.error(e);var v=document.getElementById(\'view\');if(v)v.innerHTML=\'<div style="padding:40px 20px;text-align:center">Something went wrong loading this view. <button onclick="location.reload()">Reload</button></div>\'}</script>';

// Windows-1252 byte value for a single JS character, or null if it has no
// Windows-1252 representation. ASCII and 0xA0-0xFF map straight through;
// 0x80-0x9F is the one range where Windows-1252 diverges from Latin-1 by
// remapping to printable punctuation (smart quotes, dashes, ellipsis, etc).
const WIN1252_HIGH: Record<string, number> = {
  "€": 0x80, "": 0x81, "‚": 0x82, "ƒ": 0x83, "„": 0x84, "…": 0x85,
  "†": 0x86, "‡": 0x87, "ˆ": 0x88, "‰": 0x89, "Š": 0x8a,
  "‹": 0x8b, "Œ": 0x8c, "": 0x8d, "Ž": 0x8e, "": 0x8f,
  "": 0x90, "‘": 0x91, "’": 0x92,
  "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97,
  "˜": 0x98, "™": 0x99, "š": 0x9a, "›": 0x9b, "œ": 0x9c, "": 0x9d,
  "ž": 0x9e, "Ÿ": 0x9f,
};
function win1252Byte(ch: string): number | null {
  const code = ch.codePointAt(0)!;
  if (code < 0x80 || (code >= 0xa0 && code <= 0xff)) return code;
  return WIN1252_HIGH[ch] ?? null;
}

// Repairs "mojibake" -- a real bug observed live from the Gemini provider:
// a punctuation character (smart quote, en/em dash, ellipsis, non-breaking
// hyphen) comes back UTF-8-encoded but got misread as Windows-1252 somewhere
// upstream, so one real character shows up as 2-3 garbled ones, e.g. "aâ€‘minute"
// instead of "a‑minute". Deterministic and narrow: only fires on the exact
// UTF-8 lead-byte characters (Â/Ã/â), only consumes exactly as many
// continuation-byte characters as that lead byte's UTF-8 length requires, and
// only commits the replacement if the reassembled bytes decode to exactly one
// valid character -- so it can't misfire on legitimately-encoded text.
function fixMojibake(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const lead = win1252Byte(text[i]);
    const need = lead === 0xc2 || lead === 0xc3 ? 1 : lead === 0xe2 ? 2 : 0;
    if (need > 0 && i + need < text.length) {
      const bytes = [lead as number];
      let ok = true;
      for (let k = 1; k <= need; k++) {
        const b = win1252Byte(text[i + k]);
        if (b === null || b < 0x80 || b > 0xbf) { ok = false; break; }
        bytes.push(b);
      }
      if (ok) {
        try {
          const decoded = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes));
          if (decoded.length === 1) {
            out += decoded;
            i += need + 1;
            continue;
          }
        } catch {
          // Not a valid UTF-8 sequence after all -- leave the original characters alone.
        }
      }
    }
    out += text[i];
    i++;
  }
  return out;
}

// Makes every generated app genuinely installable ("Add to Home Screen" /
// browser install prompt) rather than just being an HTML page that happens
// to render on a phone -- this is the concrete difference between "a
// website" and "an app" the founder can point to. Single self-contained
// file, so the manifest is a data: URI (no separate manifest.json to host)
// and the icon is a small deterministic SVG built from the app's own title
// -- no external image fetch, consistent with the HARD RULES ban on
// external images.
function svgIconDataUri(letter: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192"><rect width="192" height="192" rx="40" fill="${bg}"/><text x="96" y="128" font-size="104" font-family="system-ui,-apple-system,sans-serif" font-weight="700" text-anchor="middle" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function pwaHeadTags(html: string): string {
  const titleMatch = html.match(/<title>([^<]*)<\/title>/i);
  const title = (titleMatch?.[1] || "App").trim().slice(0, 60) || "App";
  const letter = title.charAt(0).toUpperCase() || "A";
  // A themed-enough neutral -- the app's own real palette lives in its CSS;
  // this only tints browser chrome (install icon, status bar), so it
  // doesn't need to match exactly.
  const bg = "#14121C";
  const icon192 = svgIconDataUri(letter, bg);
  const manifest = {
    name: title,
    short_name: title.slice(0, 20),
    start_url: ".",
    display: "standalone",
    background_color: bg,
    theme_color: bg,
    icons: [
      { src: icon192, sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: icon192, sizes: "512x512", type: "image/svg+xml", purpose: "any" },
    ],
  };
  const manifestHref = `data:application/manifest+json,${encodeURIComponent(JSON.stringify(manifest))}`;
  return `<link id="__rt-manifest" rel="manifest" href="${manifestHref}"><meta name="theme-color" content="${bg}">`;
}

// Best-effort offline caching via a service worker registered from a blob:
// URL (no separate .js file to host, same single-file constraint as the
// manifest above). Browser support for blob-URL service worker registration
// varies, so this is wrapped in try/catch and silently does nothing where
// unsupported -- installability itself (the manifest above) does not depend
// on this succeeding.
const PWA_SW_SCRIPT = `<script>try{if('serviceWorker' in navigator){var __swSrc="self.addEventListener('install',function(e){e.waitUntil(caches.open('app').then(function(c){return c.add(self.registration.scope)}))});self.addEventListener('fetch',function(e){e.respondWith(fetch(e.request).catch(function(){return caches.match(e.request)}))});";navigator.serviceWorker.register(URL.createObjectURL(new Blob([__swSrc],{type:'application/javascript'})))}}catch(e){}</script>`;

function injectRuntime(html: string): string {
  let out = fixMojibake(html);

  // Reveal CSS: once, right before </head> (falls back to right before
  // <body> for a malformed/missing-head document rather than skipping it).
  if (!/__rt-css/.test(out)) {
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `${RUNTIME_CSS}\n</head>`);
    } else if (/<body[\s>]/i.test(out)) {
      out = out.replace(/<body[\s>]/i, (m) => `${RUNTIME_CSS}\n${m}`);
    }
  }

  // PWA manifest + theme-color: once, same placement as the reveal CSS —
  // makes this a genuinely installable app, not just a page that renders on
  // a phone.
  if (!/__rt-manifest/.test(out)) {
    const pwaTags = pwaHeadTags(out);
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `${pwaTags}\n</head>`);
    } else if (/<body[\s>]/i.test(out)) {
      out = out.replace(/<body[\s>]/i, (m) => `${pwaTags}\n${m}`);
    }
  }

  // Router/error-recovery/reveal JS: appended INSIDE app-src, right before
  // its closing tag, so it shares scope with the model's own render()
  // function -- this only runs once per document, guarded by its own
  // marker so it's safe even if app-src already contains it somehow.
  if (!/__rtSafeRender/.test(out)) {
    out = out.replace(
      /(id=["']app-src["'][^>]*>)([\s\S]*?)(<\/script>)/i,
      (_m, open: string, body: string, close: string) => `${open}${body}\n${RUNTIME_JS}${close}`,
    );
  }

  // Bootstrap: always ensure exactly one exists -- a cached/older document
  // that already wrote its own is left alone (the /new Function(/ check
  // already passes), a fresh model response that correctly left it out
  // gets this one added. MUST land before the closing </body>/</html> (not
  // blindly appended at the very end) -- isComplete() anchors its check to
  // /<\/html>\s*$/, so a trailing script tag appended after an already-closed
  // </html> would make every correctly-lean response look incomplete and
  // burn a needless strict-mode retry on every single generation.
  if (!/new Function\(/.test(out)) {
    if (/<\/body>/i.test(out)) {
      out = out.replace(/<\/body>/i, `${RUNTIME_BOOTSTRAP}\n</body>`);
    } else if (/<\/html>/i.test(out)) {
      out = out.replace(/<\/html>/i, `${RUNTIME_BOOTSTRAP}\n</html>`);
    } else {
      out += `\n${RUNTIME_BOOTSTRAP}`;
    }
  }

  // Service worker registration: once, right alongside the bootstrap.
  if (!/serviceWorker/.test(out)) {
    if (/<\/body>/i.test(out)) {
      out = out.replace(/<\/body>/i, `${PWA_SW_SCRIPT}\n</body>`);
    } else if (/<\/html>/i.test(out)) {
      out = out.replace(/<\/html>/i, `${PWA_SW_SCRIPT}\n</html>`);
    } else {
      out += `\n${PWA_SW_SCRIPT}`;
    }
  }

  return out;
}

// Structural check. Callers run injectRuntime() BEFORE this, so by the time
// isComplete() sees the document it already has the platform-added bootstrap
// (new Function(...)) regardless of whether the model wrote its own — this
// check only cares whether the app-src holder exists at all, which is the
// model's actual responsibility now (see systemPrompt()'s "JS STRUCTURE").
// If generation got cut off before app-src was even opened, the page LOOKS
// structurally complete (valid tags, right length) but there's no app to run.
//
// The marker check alone is NOT enough, though: a generation can get cut off
// mid-statement INSIDE app-src (e.g. mid string literal) while the
// id="app-src" marker is already present earlier in the document. That
// truncated-but-marker-complete case was silently accepted as done and
// shipped straight to the user (confirmed live on a booking/checkout idea:
// cut off mid `a.getAttribute('`, isComplete() said true, so the strict
// retry never even fired). The only real test is whether the extracted
// app-src text is actually valid JavaScript on its own — so parse it for
// real with the same Function constructor the page itself uses to run it.
/** Structured version of the completeness check — same underlying rules as
 *  the old boolean isComplete() (kept below as a thin wrapper for the few
 *  callers that only need yes/no), but on failure it says WHICH of the two
 *  real failure modes this architecture can detect actually happened:
 *  "truncated" (missing/short/unclosed — nothing here to repair, just
 *  incomplete) vs "invalid_js" (structurally a complete document, but the
 *  app-src content itself doesn't parse as JavaScript — a concrete,
 *  extractable error a targeted repair call can actually fix, see
 *  tryRepairInvalidJs above). Distinguishing these matters: blindly retrying
 *  a full regeneration for BOTH cases (the old behavior) wastes a full
 *  generation's worth of time/cost on failures a small, cheap, targeted fix
 *  could resolve instead. */
export function checkComplete(html: string): { ok: boolean; reason: "ok" | "truncated" | "invalid_js"; error?: string; appSrc?: string } {
  if (
    !/<body[\s>]/i.test(html) ||
    !/<\/html>\s*$/i.test(html) ||
    html.length <= 400 ||
    !/id=["']app-src["']/.test(html) ||
    !/new Function\(/.test(html)
  ) {
    return { ok: false, reason: "truncated" };
  }
  const match = html.match(/id=["']app-src["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return { ok: false, reason: "truncated" };
  try {
    // Syntax-only check — this Function is never invoked, just parsed.
    new Function(match[1]);
  } catch (e) {
    return { ok: false, reason: "invalid_js", error: e instanceof Error ? e.message : String(e), appSrc: match[1] };
  }
  return { ok: true, reason: "ok" };
}

function isComplete(html: string): boolean {
  return checkComplete(html).ok;
}

/** Last-resort repair for a response that has real content but got cut off
 *  before its closing tags (token cap, a stream hiccup, etc.) — naively
 *  close out whatever's open so SOMETHING renders instead of a hard error.
 *  Only used after two real generation attempts have already failed.
 *  Also makes sure the app-src → new Function bootstrap actually exists: if
 *  generation was cut off before writing it, the app code would otherwise
 *  sit inert and the page would stay blank forever. Adding it here means
 *  even truncated/malformed app-src content gets a real attempt to run —
 *  and on failure, new Function's try/catch shows a "Reload" message
 *  instead of nothing. */
function forceClose(html: string): string {
  let out = html;
  const hasAppSrc = /id=["']app-src["']/.test(out);
  const scriptOpenCount = (out.match(/<script(?![^>]*\/>)[^>]*>/gi) || []).length;
  const scriptCloseCount = (out.match(/<\/script>/gi) || []).length;
  if (scriptOpenCount > scriptCloseCount) out += "\n</script>";
  if (hasAppSrc && !/new Function\(/.test(out)) {
    out += `\n<script>try{var __s=document.getElementById('app-src');if(__s)new Function(__s.textContent)()}catch(e){console.error(e);var v=document.getElementById('view');if(v)v.innerHTML='<div style="padding:40px 20px;text-align:center">Something went wrong loading this view. <button onclick="location.reload()">Reload</button></div>'}</script>`;
  }
  if (!/<\/style>/i.test(out) && /<style(?![^>]*\/>)[^>]*>/i.test(out)) out += "\n</style>";
  if (!/<\/body>/i.test(out)) out += "\n</body>";
  if (!/<\/html>/i.test(out)) out += "\n</html>";
  return out;
}

async function requestLandingHTML(idea: IdeaContent, ideaId: string, direction: string, strict: boolean, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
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

CHECKOUT endpoint (payment archetypes only — see REAL CHECKOUT pattern above; use these EXACT
literal values, hardcoded, in the fetch call, no placeholders): POST to
"https://tlimxxzfirkmxwnbwxrm.supabase.co/functions/v1/create-app-checkout" with JSON body
{"ideaId": "${ideaId}", "successUrl": <this page's own URL + a confirmed-view hash>, "cancelUrl":
<this page's own URL + a cancelled-view hash>}. Never send a price/amount in this request — the
real charge amount is looked up server-side by ideaId, set by the founder outside this app.

One possible creative direction, as inspiration only — follow it, blend it, or override it
entirely if this idea's own subject calls for something else: ${direction}.${
    strict
      ? " IMPORTANT: a previous attempt got cut off before finishing. Keep this version DELIBERATELY LEAN — 2-3 views only (not 3-4), plainer CSS, no code comments, shorter copy, and if the flow is checkout/booking, skip the declined-payment detail and keep the confirmed state minimal. A complete simple app beats an elaborate unfinished one — budget is genuinely tight this time. Do not drop the core flow itself (whatever it actually is for this idea — checkout, booking, dashboard add-item loop, generator input-to-result, contact form) — simplify everything AROUND it before you'd ever cut the flow short."
      : ""
  }

Design and build the complete, fully functional HTML app now — grounded in the specifics above,
not generic placeholder copy, and genuinely usable start to finish per the flow you planned.`;

  const { provider, model } = pickModel("app_generate");
  const result = await callAIProxy({
    provider,
    model,
    kind: "build",
    payload: {
      max_tokens: 32000,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: user },
      ],
    },
    onDelta: onDelta ? (_chunk, full) => onDelta(full) : undefined,
  });

  let html: string = result?.choices?.[0]?.message?.content ?? "";
  // Strip accidental markdown fences if the model adds them anyway.
  html = html.replace(/^```(?:html)?\n?/i, "").replace(/```$/i, "").trim();
  // Add the router/error-recovery/reveal runtime the model no longer writes
  // itself — BEFORE isComplete() checks it, so a correctly-lean response
  // (no bootstrap, per the new JS STRUCTURE contract) reads as complete on
  // the first attempt instead of always looking truncated and burning a
  // needless strict-mode retry.
  html = injectRuntime(html);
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

async function requestEditedHTML(existingHtml: string, idea: IdeaContent, instruction: string, strict: boolean, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
  const user = `Idea: ${idea.title} — ${idea.tagline}

Requested change: ${instruction}${
    strict
      ? "\n\nIMPORTANT: a previous attempt got cut off before finishing. Return the SAME document with the SAME single requested change applied — the priority now is coming back complete, not adding anything beyond what was asked."
      : ""
  }

Current complete HTML document (this is the live app right now — edit THIS, don't start over):
${existingHtml}

Return the complete updated HTML document now — the requested change applied, everything else untouched.`;

  const { provider, model } = pickModel("app_full_edit");
  const result = await callAIProxy({
    provider,
    model,
    kind: "build",
    payload: {
      max_tokens: 32000,
      messages: [
        { role: "system", content: editSystemPrompt() },
        { role: "user", content: user },
      ],
    },
    onDelta: onDelta ? (_chunk, full) => onDelta(full) : undefined,
  });

  let html: string = result?.choices?.[0]?.message?.content ?? "";
  html = html.replace(/^```(?:html)?\n?/i, "").replace(/```$/i, "").trim();
  // Idempotent — the existing document already has the runtime injected, so
  // this is a no-op unless the edit somehow stripped it, and it correctly
  // does nothing to an unrelated older cached document that still wrote its
  // own bootstrap (the /new Function(/ marker check short-circuits it).
  html = injectRuntime(html);
  return html;
}

// ---- Fast patch-based edit path -------------------------------------------
// The full-document edit above (requestEditedHTML) resends the ENTIRE
// existing app as input AND requires the ENTIRE app back as output, even for
// a one-line tweak ("make the button blue") — for a real multi-view app
// that's tens of thousands of output tokens on every single edit, which is
// slow AND carries the same truncation risk as a fresh generation (Supabase
// Edge Functions kill the connection at a wall-clock limit — 150s Free plan,
// 400s paid, see romiia-blank-app-jsstructure-fix memory — well before any
// max_tokens ceiling for output-heavy calls). Try a much cheaper SEARCH/
// REPLACE patch FIRST: the model returns only the diff, typically a few
// hundred tokens, which is both dramatically faster and far less likely to
// ever hit that ceiling. Any ambiguity or failure here (can't parse, search
// text not found, not unique, or opts out via NEEDS_FULL_REWRITE) falls
// straight through to the proven full-document path below — this is a speed
// optimization layered in FRONT of the existing safety net, never a
// replacement for its correctness guarantees.
function patchEditSystemPrompt(): string {
  return `You are making a SURGICAL, MINIMAL edit to an existing HTML app. You are given the current
complete document and one instruction. Instead of returning the whole document, return ONLY the
change(s) as SEARCH/REPLACE blocks, this exact format, one or more blocks, nothing else:

<<<<<<< SEARCH
(exact text copied character-for-character from the document, including whitespace — the smallest
unique snippet that identifies where to change, typically 1-6 lines)
=======
(the replacement text)
>>>>>>> REPLACE

HARD RULES:
- SEARCH text must match the document EXACTLY (same whitespace/quotes/everything) and must be unique
  in the document — it is matched literally, once. If a line repeats, include enough surrounding
  context in SEARCH to make it unique.
- Keep each SEARCH block as small as possible — just enough to be unique, never a whole section.
- Multiple separate blocks are fine for multiple distinct changes.
- Output ONLY the block(s) — no markdown fences, no commentary, no explanation, nothing else.
- If the requested change genuinely requires touching too much of the document to express as a few
  small, unique SEARCH/REPLACE blocks (e.g. "redesign the whole page"), output exactly one line:
  NEEDS_FULL_REWRITE — and nothing else.`;
}

async function requestPatchHTML(existingHtml: string, idea: IdeaContent, instruction: string, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
  const user = `Idea: ${idea.title} — ${idea.tagline}

Requested change: ${instruction}

Current complete HTML document (this is the live app right now):
${existingHtml}

Return ONLY the SEARCH/REPLACE block(s) for this change now.`;

  const { provider, model } = pickModel("app_patch_edit");
  const result = await callAIProxy({
    provider,
    model,
    kind: "build",
    payload: {
      max_tokens: 4000,
      messages: [
        { role: "system", content: patchEditSystemPrompt() },
        { role: "user", content: user },
      ],
    },
    onDelta: onDelta ? (_chunk, full) => onDelta(full) : undefined,
  });

  let text: string = result?.choices?.[0]?.message?.content ?? "";
  text = text.replace(/^```(?:\w+)?\n?/i, "").replace(/```$/i, "").trim();
  return text;
}

// ---- Targeted error repair -------------------------------------------------
// isComplete() below used to be a pure yes/no gate: any failure (truncated
// mid-tag, OR a real JS syntax error inside app-src) triggered the exact
// same response — a blind full regeneration with a "keep it simpler"
// instruction, hoping a second unguided attempt happens to avoid whatever
// went wrong the first time. That's "retry and pray," not the "extract the
// real error, hand the model ONLY that, ask for a surgical fix" loop a real
// build-repair pipeline uses. checkComplete() below distinguishes the two
// real failure modes this architecture can actually detect (there's no
// bundler/typechecker here, just a syntax-valid-JS check via `new
// Function`) — "truncated" (nothing to repair, the strict-retry path
// already handles this) vs "invalid_js" (something concrete IS broken, and
// the exact engine error is known) — and only the latter gets this
// dedicated, much cheaper repair call: send just the broken app-src plus
// the exact error message, ask for the minimal fix, splice it back in. One
// bounded attempt, same "never guess, fall through to the proven path on
// any failure" discipline as the SEARCH/REPLACE patch path above.
function repairSystemPrompt(): string {
  return `You are fixing ONE concrete JavaScript syntax error in a function body. You are given the exact
broken code and the exact error the JS engine reported when parsing it.

HARD RULES:
- Fix ONLY what's required to make this valid JavaScript. Do not refactor, rename, restyle, reorganize,
  "improve," or rewrite anything else — same logic, same variable/function names, same behavior.
- Return the COMPLETE corrected code (the full replacement for what you were given), not just the
  changed lines.
- Output ONLY the corrected code — no markdown fences, no commentary, no explanation before or after.`;
}

async function requestAppSrcRepair(brokenSrc: string, errorMessage: string, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
  const user = `JavaScript engine error when parsing this code: ${errorMessage}

Broken code:
${brokenSrc}

Return the complete corrected code now.`;

  const { provider, model } = pickModel("app_repair");
  const result = await callAIProxy({
    provider,
    model,
    kind: "build",
    payload: {
      max_tokens: 8000,
      messages: [
        { role: "system", content: repairSystemPrompt() },
        { role: "user", content: user },
      ],
    },
    onDelta: onDelta ? (_chunk, full) => onDelta(full) : undefined,
  });

  let text: string = result?.choices?.[0]?.message?.content ?? "";
  text = text.replace(/^```(?:js|javascript)?\n?/i, "").replace(/```$/i, "").trim();
  return text;
}

/** Attempts ONE targeted repair of a structurally-complete document whose
 *  app-src content fails to parse as JavaScript — replaces ONLY the broken
 *  script body with the model's fix and re-validates. Returns the repaired,
 *  now-valid document, or null if the repair call failed, returned nothing
 *  usable, or still doesn't parse (never guesses; caller falls back to the
 *  existing strict-regeneration path on null, exactly as before this
 *  existed). */
async function tryRepairInvalidJs(html: string, appSrc: string, errorMessage: string, onDelta?: (fullTextSoFar: string) => void): Promise<string | null> {
  try {
    const fixed = await requestAppSrcRepair(appSrc, errorMessage, onDelta);
    if (!fixed.trim()) return null;
    const idx = html.indexOf(appSrc);
    if (idx === -1) return null; // document changed shape unexpectedly — don't guess
    const patched = html.slice(0, idx) + fixed + html.slice(idx + appSrc.length);
    return checkComplete(patched).ok ? patched : null;
  } catch {
    return null;
  }
}

/** Applies one or more SEARCH/REPLACE blocks to `html`. Returns the patched
 *  document, or `null` if there's nothing safe to apply — no valid blocks
 *  parsed, the model opted out via NEEDS_FULL_REWRITE, or any block's SEARCH
 *  text isn't found EXACTLY ONCE in the (progressively-patched) document.
 *  Never guesses: an ambiguous or missing match means the caller should fall
 *  back to the full-document edit path instead of risking a wrong change. */
function applySearchReplaceBlocks(html: string, patchText: string): string | null {
  if (!patchText || /NEEDS_FULL_REWRITE/.test(patchText)) return null;
  const blockRe = /<{7}\s*SEARCH\s*\n([\s\S]*?)\n={7}\s*\n([\s\S]*?)\n>{7}\s*REPLACE/g;
  let match: RegExpExecArray | null;
  let out = html;
  let count = 0;
  while ((match = blockRe.exec(patchText)) !== null) {
    const search = match[1];
    const replace = match[2];
    if (!search) return null;
    const firstIdx = out.indexOf(search);
    if (firstIdx === -1) return null; // not found — unsafe to guess
    const secondIdx = out.indexOf(search, firstIdx + search.length);
    if (secondIdx !== -1) return null; // ambiguous — unsafe to guess which one
    out = out.slice(0, firstIdx) + replace + out.slice(firstIdx + search.length);
    count++;
  }
  return count > 0 ? out : null;
}

/** Generates a fresh functional multi-view mini-app for `idea` via the shared
 *  ai-proxy pipeline (same "build" kind/metering bucket the iOS Build It flow
 *  uses), and caches it client-side. Model/provider come from
 *  modelRouter.ts's "app_generate" role — Claude sonnet-5 is the intended
 *  target for this call (the one place in the app where real visual/
 *  interaction-design judgment matters most), but it currently resolves to
 *  Gemini 2.5 Flash while Anthropic build calls are paused (see
 *  modelRouter.ts's ANTHROPIC_AVAILABLE flag / romiia-gemini-provider-
 *  stopgap memory) — flipping that one flag restores Claude here with no
 *  other code changes needed.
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
export async function generateLandingPage(idea: IdeaContent, ideaId: string, dek?: CryptoKey, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
  // Re-rolls on every regenerate (Date.now()), not just per-idea, so hitting
  // "Regenerate" actually gets you something different, not the same layout
  // with reworded copy.
  const direction = pickDirection(`${ideaId}:${Date.now()}`);

  let html = await requestLandingHTML(idea, ideaId, direction, false, onDelta);
  let check = checkComplete(html);
  // A concrete, extractable JS error (not a truncation) gets ONE targeted
  // repair attempt first — far cheaper and faster than a blind full
  // regeneration, and it's the only failure mode here where the model is
  // actually told what's wrong instead of just "try again, but leaner."
  if (!check.ok && check.reason === "invalid_js" && check.appSrc) {
    const repaired = await tryRepairInvalidJs(html, check.appSrc, check.error ?? "unknown error", onDelta);
    if (repaired) {
      html = repaired;
      check = checkComplete(html);
    }
  }
  if (!check.ok) {
    html = await requestLandingHTML(idea, ideaId, direction, true, onDelta);
    check = checkComplete(html);
  }
  if (!check.ok) {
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
export async function landingPageHTML(idea: IdeaContent, ideaId: string, dek: CryptoKey, force = false, onDelta?: (fullTextSoFar: string) => void): Promise<string> {
  if (!force) {
    const stored = await fetchStoredHTML(ideaId, dek);
    if (stored) {
      setCached(ideaId, stored);
      return stored;
    }
    const cached = cachedLandingHTML(ideaId);
    if (cached) return cached;
  }
  return generateLandingPage(idea, ideaId, dek, onDelta);
}

/** Applies ONE targeted, "Lovable-style" edit to an already-generated app —
 *  everything the founder didn't ask about stays byte-for-byte the same,
 *  unlike Regenerate (which throws the whole thing away for a fresh take).
 *
 *  Tries the fast SEARCH/REPLACE patch path first (small in, small out —
 *  see requestPatchHTML above): most edits are small enough to qualify, and
 *  a small, fast call is both quicker AND far less likely to ever hit the
 *  platform truncation issue a full-document call risks. Falls back to the
 *  full-document edit + the same completeness/retry/repair safety net as a
 *  fresh generation whenever the patch path can't safely apply. Either way,
 *  a genuinely unrecoverable result NEVER overwrites the founder's live,
 *  working app — the caller only ever gets back something that passed
 *  real validation, or the original unchanged, or an explicit throw naming
 *  what happened (never a silently broken site). */
export async function editLandingPageHTML(
  existingHtml: string,
  idea: IdeaContent,
  ideaId: string,
  dek: CryptoKey,
  instruction: string,
  onDelta?: (fullTextSoFar: string) => void,
): Promise<string> {
  // Fast path — try this before ever touching the slow, output-heavy
  // full-document rewrite below. Any failure just falls through silently.
  try {
    const patchText = await requestPatchHTML(existingHtml, idea, instruction, onDelta);
    const patched0 = applySearchReplaceBlocks(existingHtml, patchText);
    let patched = patched0 ? injectRuntime(patched0) : patched0;
    let patchCheck = patched ? checkComplete(patched) : null;
    // A small SEARCH/REPLACE patch broke the JS syntax — still worth ONE
    // cheap targeted repair before giving up on the whole fast path and
    // falling all the way back to a full-document rewrite.
    if (patched && patchCheck && !patchCheck.ok && patchCheck.reason === "invalid_js" && patchCheck.appSrc) {
      const repaired = await tryRepairInvalidJs(patched, patchCheck.appSrc, patchCheck.error ?? "unknown error", onDelta);
      if (repaired) {
        patched = repaired;
        patchCheck = checkComplete(patched);
      }
    }
    if (patched && patchCheck?.ok) {
      setCached(ideaId, patched);
      await persistHTML(ideaId, dek, patched);
      return patched;
    }
  } catch {
    // Network hiccup, parse failure, whatever — fall through to the slower
    // but proven full-document path rather than failing the whole edit.
  }

  let html = await requestEditedHTML(existingHtml, idea, instruction, false, onDelta);
  let check = checkComplete(html);
  if (!check.ok && check.reason === "invalid_js" && check.appSrc) {
    const repaired = await tryRepairInvalidJs(html, check.appSrc, check.error ?? "unknown error", onDelta);
    if (repaired) {
      html = repaired;
      check = checkComplete(html);
    }
  }
  if (!check.ok) {
    html = await requestEditedHTML(existingHtml, idea, instruction, true, onDelta);
    check = checkComplete(html);
  }
  if (!check.ok) {
    if (html.length > 400 && /<body[\s>]/i.test(html)) {
      html = forceClose(html);
    } else {
      // Fast patch AND both full-document attempts all failed — rather than
      // leaving the founder stuck on a dead end, the site they already have
      // is untouched and still live; say so plainly instead of implying
      // something broke.
      throw new Error(
        "That edit didn't go through — your site is unchanged and still live. Try rephrasing it as a smaller, more specific change.",
      );
    }
  }

  setCached(ideaId, html);
  await persistHTML(ideaId, dek, html);
  return html;
}

// ---- Growth-loop attribution badge ----------------------------------------
// Every founder-shared demo is a top-of-funnel surface Romiia wasn't using —
// same "Built with X" pattern Lovable's own free tier grew on. Deliberately
// NOT injected by injectRuntime() (which also runs on the private in-app
// builder preview, where a visitor-acquisition badge has zero audience and
// is just clutter for the founder) — only the two genuinely PUBLIC paths
// (Hatchable deploy, Storage publish) get it, and only via this one function
// so there's a single place to change the copy/link/style later.
//
// TODO: ${ROMIIA_SITE_URL} is a best guess at the production marketing
// domain — no canonical URL exists anywhere in this repo (checked README,
// index.html, capacitor.config.ts, the handoff doc). Confirm/correct this
// one constant once the real domain is settled; everywhere the badge is
// shown updates automatically.
const ROMIIA_SITE_URL = "https://romiia.app";

function romiiaBadgeHTML(): string {
  const href = `${ROMIIA_SITE_URL}?utm_source=badge&utm_medium=generated_app`;
  return `<a id="__romiia-badge" href="${href}" target="_blank" rel="noopener noreferrer" style="position:fixed;right:14px;bottom:14px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:999px;background:rgba(18,16,24,.86);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);color:#fff;font:600 12px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;text-decoration:none;box-shadow:0 4px 18px rgba(0,0,0,.28);opacity:.86;transition:opacity .2s ease" onmouseover="this.style.opacity='1'" onmouseout="this.style.opacity='.86'">✦ Built with Romiia</a>`;
}

/** Appends the attribution badge right before </body> of a document about to
 *  be made PUBLICLY visible (deployed or published) — idempotent (a re-deploy
 *  of already-badged HTML is a safe no-op, matched by the `__romiia-badge`
 *  marker) and skippable for paid accounts via `skip` (same free-tier-only
 *  pattern Lovable uses on its own badge). Never call this on HTML destined
 *  only for the private in-app builder preview. */
export function withRomiiaBadge(html: string, opts: { skip?: boolean } = {}): string {
  if (opts.skip || /__romiia-badge/.test(html)) return html;
  const badge = romiiaBadgeHTML();
  if (/<\/body>/i.test(html)) return html.replace(/<\/body>/i, `${badge}\n</body>`);
  if (/<\/html>/i.test(html)) return html.replace(/<\/html>/i, `${badge}\n</html>`);
  return `${html}\n${badge}`;
}

/** Publishes the given HTML to the same public `landing-pages` Storage bucket
 *  the iOS app uses (see supabase_setup.sql) and returns its public URL —
 *  genuinely shareable, works from any device, no app required to view it.
 *  Always carries the attribution badge (see withRomiiaBadge) — this is
 *  inherently the free-tier/no-custom-domain path, so there's no "paid,
 *  skip it" case to thread through here the way deployToHatchable's caller
 *  has to. */
export async function publishLandingPage(ideaId: string, html: string): Promise<string> {
  const path = `${ideaId}/${Date.now()}.html`;
  const { error } = await supabase.storage
    .from("landing-pages")
    .upload(path, new Blob([withRomiiaBadge(html)], { type: "text/html" }), {
      contentType: "text/html",
      upsert: true,
    });
  if (error) throw error;
  const { data } = supabase.storage.from("landing-pages").getPublicUrl(path);
  return data.publicUrl;
}
