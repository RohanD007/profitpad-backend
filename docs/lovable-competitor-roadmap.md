# Romiia vs. Lovable — a zero-budget path to real competition

## The honest gap

Lovable's core product is: type a prompt, get a **real, multi-file React/TypeScript codebase** running in a sandbox with real npm installs, real builds, GitHub sync, and one-click deploy. Romiia's generator today produces **one self-contained HTML file** — clever (hash routing, real state, patch-based edits, a repair loop), but it is fundamentally a different, smaller thing than what Lovable ships. That's the real gap, and no amount of prompt tuning closes it. Closing it means changing what gets generated, not just how well it's generated.

The good news: the expensive-looking parts of Lovable's stack (cloud sandboxes, Firecracker VMs, a Playwright fleet) are not actually required to close this gap. There's a genuinely free path to "real multi-file project, real npm packages, real build errors" that doesn't touch a paid server at all.

## The one free move that matters most: Sandpack

[Sandpack](https://sandpack.codesandbox.io/) is CodeSandbox's own in-browser bundler, **open-sourced, MIT-licensed, free** (`@codesandbox/sandpack-react`). It runs a real bundler *in the visitor's browser* — npm packages, hot reload, real build-error overlays, Vite/React/Next templates — with zero server infrastructure to pay for. This is the actual mechanism that would let Romiia generate:

```
src/
  App.tsx
  components/
    Header.tsx
    Checkout.tsx
  lib/
    state.ts
```

instead of one `<script id="app-src">` blob, and preview it live with **real build errors**, not just a `new Function()` syntax check. This is the single highest-leverage change available — it's the one thing that actually makes Romiia's output comparable to Lovable's, not just prettier.

(We looked at StackBlitz WebContainers too — genuinely more powerful, but it requires a **paid commercial license for any for-profit production use** once past the prototype stage, so it's not a zero-budget option right now. Worth revisiting once there's revenue.)

**What this costs**: no new infrastructure — Sandpack runs client-side and uses CodeSandbox's free hosted bundler service by default. It costs *engineering time*: a real rewrite of the generation prompt (multi-file output instead of one document), a new Sandpack-based preview panel replacing the current Blob-URL iframe, a new storage shape (today `ideas.landing_html` is one encrypted string — this becomes a file tree), and a rework of the chat-edit/patch system to diff individual files instead of SEARCH/REPLACE against one document. This is a multi-day rebuild of the core generation pipeline, not a quick patch — which is why I'm not just starting it silently.

## Two more free wins, once the file-tree exists

- **GitHub sync** — a GitHub OAuth App + Octokit is free. Push the generated project to the founder's own repo. This is a real Lovable feature (escape platform lock-in) and costs nothing beyond engineering time.
- **One-click deploy** — Vercel/Netlify/Cloudflare Pages all have generous free-tier deploy APIs. Ship the generated project to a live URL via API token, no hosting infra of our own to run or pay for.

Both of these depend on the file-tree rewrite above — they need a real multi-file project to push/deploy, not a single HTML blob (Romiia already has a version of "deploy" via Hatchable, but a real Vercel/Netlify push is closer to what Lovable users expect).

## Where actual money would eventually help (not needed yet)

[E2B](https://e2b.dev) has a **Hobby tier: 100 free sandbox-hours/month**, no card required. That's enough to run real `npm run build`/`npm test` validation for a meaningful slice of usage before any paid tier (Pro starts at $150/mo) is needed. This is the natural next step *after* Sandpack ships and only if client-side bundle-error feedback stops being enough — e.g. once founders want real backend code (API routes, server functions) that can't run in-browser.

## The move that isn't about infrastructure at all

Lovable is a generic app builder for anyone. Romiia isn't — it's an idea-validation and business-coaching platform that *also* builds you a working demo. Nobody switches tools over marginal build-quality improvements; they switch because the *whole workflow* is better. The Build Journey, founder profile, market scoring, cofounder chat, commit-to-build tracking — none of that exists in Lovable at all. That's not a consolation prize, it's the actual wedge: "Lovable builds you an app. Romiia tells you if the idea is worth building, then builds it, then coaches you to your first dollar." Positioning and marketing this gap matters as much as the Sandpack rewrite — arguably more, on zero budget.

## Recommended sequence

1. **Sandpack rewrite** (biggest lift, biggest payoff) — real multi-file generation + live in-browser preview with real build errors.
2. **GitHub sync** — cheap once #1 exists.
3. **Real one-click deploy** (Vercel/Netlify API) — cheap once #1 exists.
4. **E2B Hobby tier** for real build/test validation — only once free client-side signal isn't enough, and only for the founders who'd actually benefit (e.g. paid tier).
5. Keep pushing the idea-validation/coaching differentiation in the product and in how it's talked about — this is free and it's the actual moat.

This doc is meant to be a starting point for a conversation, not a locked plan — steps 2–4 are genuinely cheap once #1 is done, but #1 alone is a real multi-day rebuild of the current generation pipeline, and I want your go-ahead on sequencing before I start tearing up a pipeline that currently works.

## Not just "equal to Lovable" — where Romiia can actually be BETTER

Feature parity gets you to a tie, not a win. Four things could make Romiia genuinely better, not just caught-up:

**Speed of iteration.** Lovable's edit loop round-trips through a real cloud sandbox — boot, npm install, build — every time. Romiia's current patch-based SEARCH/REPLACE edit + streaming UI is already faster for small changes. If the Sandpack rewrite is done right (bundling happens client-side, not server-round-trip), Romiia can stay faster than Lovable's own edit loop, not just catch up to its output quality. Worth protecting explicitly as a design constraint during the rewrite, not an accident to hope for.

**Design that doesn't look AI-generated.** A common complaint about AI builders (Lovable included) is that outputs converge on the same few "AI slop" looks — generic gradient SaaS cards, the same rounded-corner component library reused everywhere. `landingPage.ts`'s system prompt already explicitly fights this (it names and avoids the three most common AI-default looks, and derives idea-specific Design DNA per generation). That's a real, defensible difference if kept sharp — it's easy to erode by accident during a big rewrite, worth explicitly testing for after the Sandpack move.

**Outcome over output.** Lovable's job ends when the app builds. Romiia's Build Journey, founder profile, market scoring, cofounder chat, and the Agent's autonomous next-step nudging are all about getting to a *first paying customer*, not a working demo. Nobody switches tools for a marginally better code generator; they switch for a materially different workflow. This is worth leaning into harder in-product — e.g. the cofounder chat could proactively surface "you haven't logged progress in N days" or "your next milestone is X" more assertively, not just wait to be asked.

**Zero-cost organic growth, built into the product.** Right now `publishLandingPage()` writes a generated app to a public Storage URL with no attribution back to Romiia — every shared demo is a missed acquisition surface. Lovable's own free-tier badge on generated apps is a large, well-documented part of how it grew without paid marketing. A small, tasteful "Built with Romiia" badge/link on published pages (removable on a paid tier, same pattern Lovable uses) is a same-day build, free, and turns every founder's shared demo into a top-of-funnel channel. This is the single fastest, cheapest thing to ship of everything in this document.
