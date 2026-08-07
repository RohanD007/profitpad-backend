import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import {
  Sparkles, ChevronRight, ChevronLeft, Layers, FileText, Zap, ShieldCheck,
  MessageCircle, Copy, Flag, Target, MessageSquare, Globe, Hammer,
  Megaphone, Users, DollarSign, Repeat2, Check, Circle, MapPin, ArrowUpRight,
  Bookmark, Sparkle, Heart, Flame, TrendingUp, Wand2, AlertTriangle, Map,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getIdea, updateIdea, toggleFavorite, setIdeaPrice, type IdeaContent, type StoredIdea } from "@/lib/ideaContent";
import { stripeConnectStatus } from "@/lib/stripeConnect";
import { loadValidation, peekValidation, applyValidatePatch, type ValidationResult } from "@/lib/validate";
import { landingPageHTML, editLandingPageHTML, cachedLandingHTML, withRomiiaBadge } from "@/lib/landingPage";
import { deployToHatchable, HatchableNotConnectedError } from "@/lib/hatchable";
import { useSubscription } from "@/hooks/use-subscription";
import { loadBuildKit, type BuildKit } from "@/lib/buildKit";
import { chatWithIdea, loadChatHistory, saveChatHistory, scopePatchToMessage, type ChatMessage, type ChatReply, type ContentPatch } from "@/lib/chat";
import { MILESTONES, PHASES, loadProofs, setProof, isValidProof, verifyLink, type Proof, type Milestone } from "@/lib/buildJourney";
import { loadDeepDive, peekDeepDive, applyDeepDivePatch, type DeepDive } from "@/lib/deepDive";
import { loadScoreExplain, type ScoreExplain } from "@/lib/scoreExplain";
import { loadMove, completeMoveAndPlanNext, getMomentum, type CoPilotMove } from "@/lib/copilot";
import { fetchFounderProfile, founderPromptContext } from "@/lib/founderProfile";
import { recordActivity } from "@/lib/streak";
import { runAgent, loadAgentRuns, approveRedditDraft, type AgentRun, type RedditDraft } from "@/lib/agent";
import { isCommitted, commitToBuild, clearCommitment } from "@/lib/commit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LiveBackground } from "@/components/LiveBackground";
import { AppShell } from "@/components/AppShell";
import { PillTabBar, Sheet, Surface } from "@/components/Brand";
import { BRAND, GRADIENTS, STUDIO } from "@/lib/theme";
import { cn } from "@/lib/utils";

gsap.registerPlugin(SplitText);
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

type SheetId = "build" | "journey" | "strategy" | "breakdown" | "agent" | "chat" | "explain" | "validate" | null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MILESTONE_ICONS: Record<string, any> = {
  scope: Target,
  "message-circle": MessageSquare,
  globe: Globe,
  hammer: Hammer,
  megaphone: Megaphone,
  users: Users,
  "dollar-sign": DollarSign,
  repeat: Repeat2,
};

/** Same "THEIR PROGRESS SO FAR" idea iOS's IdeaDeepChatService.respond(progress:)
 *  is fed — a short, local (instant, no network) summary of Build Journey
 *  progress so chat can pick up where the founder left off instead of
 *  re-asking what phase they're in. */
function buildProgressContext(ideaId: string): string {
  const proofs = loadProofs(ideaId);
  const done = MILESTONES.filter((m) => proofs[m.id]?.verified || proofs[m.id]?.value);
  if (done.length === 0) return "";
  const currentPhase = MILESTONES.find((m) => !(proofs[m.id]?.verified || proofs[m.id]?.value))?.phase
    ?? MILESTONES[MILESTONES.length - 1].phase;
  return `${done.length} of ${MILESTONES.length} Build Journey milestones done (currently in the "${currentPhase}" phase). Completed: ${done.map((m) => m.title).join(", ")}.`;
}

/** Web port of HistoryResultScreen (GenerateView.swift's ResultScreen shares the
 *  same building blocks). Order matches the real screen exactly: header with a
 *  back button, "Build this one" commit row, landing-page tap card, score
 *  snapshot (ring + gauges), the Build Journey row, the Romiia Agent button, an
 *  INLINE expandable Validate card, Strategy button, Breakdown button, then the
 *  full-width Chat button. No bottom Share/New-idea row — that only exists on
 *  the fresh-generation screen, not here. */
export default function IdeaDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, dek } = useAuth();
  const navigate = useNavigate();

  const [idea, setIdea] = useState<StoredIdea | null>(null);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState<SheetId>(null);
  const [committed, setCommitted] = useState(false);
  const [journeyDone, setJourneyDone] = useState(0);
  const [favBusy, setFavBusy] = useState(false);
  // Which orbit-dial node is currently focused (browsed via the wheel, not
  // yet opened) — see ModuleBoard below.
  const [activeIdx, setActiveIdx] = useState(0);
  // Bumped after any chat-driven edit to Strategy/Breakdown/Validate — those
  // sheets/cards cache their own generation in a local `dd`/`result` state
  // set once on mount, so a cache write from chat alone wouldn't show up in
  // an already-mounted component. Using this as their `key` forces a remount
  // (and therefore a fresh cache read, which is instant) right after an edit.
  const [refreshKey, setRefreshKey] = useState(0);

  const mainRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);

  // Master entrance: headline splits into words and rises in (GSAP
  // SplitText), the tagline fades right after, then every bento tile
  // cascades in with a little overshoot (back.out) — one orchestrated
  // sequence on load instead of scattered per-element animations, since
  // the whole page is above the fold and there's nothing to scroll-trigger.
  useEffect(() => {
    const root = mainRef.current;
    if (!idea || !root) return;
    const tiles = root.querySelectorAll<HTMLElement>(".bento-tile");

    if (prefersReducedMotion()) {
      gsap.set(tiles, { opacity: 1, y: 0, scale: 1 });
      if (taglineRef.current) gsap.set(taglineRef.current, { opacity: 1, y: 0 });
      return;
    }

    let split: SplitText | null = null;
    const tl = gsap.timeline();

    if (titleRef.current) {
      split = SplitText.create(titleRef.current, { type: "words" });
      gsap.set(split.words, { yPercent: 120, opacity: 0 });
      tl.to(split.words, { yPercent: 0, opacity: 1, duration: 0.7, ease: "power4.out", stagger: 0.05 }, 0);
    }
    if (taglineRef.current) {
      gsap.set(taglineRef.current, { opacity: 0, y: 12 });
      tl.to(taglineRef.current, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" }, 0.25);
    }
    gsap.set(tiles, { opacity: 0, y: 26, scale: 0.94 });
    tl.to(tiles, { opacity: 1, y: 0, scale: 1, duration: 0.6, ease: "back.out(1.5)", stagger: 0.06 }, 0.35);

    return () => {
      tl.kill();
      split?.revert();
    };
  }, [idea?.id]);

  useEffect(() => {
    if (!user || !dek || !id) return;
    getIdea(user.id, dek, id)
      .then((i) => {
        setIdea(i);
        if (i) {
          setCommitted(isCommitted(i.id));
          setJourneyDone(Object.keys(loadProofs(i.id)).length);
        }
      })
      .finally(() => setLoading(false));
  }, [user, dek, id]);

  /** Applies a chat-approved patch to whichever section(s) it actually
   *  touched — idea fields go through the normal encrypted updateIdea path
   *  (and update `idea` state immediately, since the hero/title/tagline
   *  read straight from it); Strategy/Breakdown go into the shared deepDive
   *  cache; Validate goes into its own cache. Each piece is independent —
   *  a patch can touch just one of these, or several at once — and nothing
   *  not present in the patch is touched at all. */
  const applyPatch = async (patch: ContentPatch) => {
    if (!idea || !dek) return;

    const { strategy, breakdown, validate, ...ideaFields } = patch;

    if (Object.keys(ideaFields).length > 0) {
      const next: StoredIdea = { ...idea, ...ideaFields };
      setIdea(next);
      await updateIdea(dek, idea.id, next);
    }

    if (strategy || breakdown) {
      applyDeepDivePatch(idea.id, { ...strategy, ...breakdown });
    }

    if (validate) {
      applyValidatePatch(idea.id, validate);
    }

    if (strategy || breakdown || validate) {
      setRefreshKey((k) => k + 1);
    }
  };

  const toggleCommit = () => {
    if (!idea) return;
    if (committed) { clearCommitment(); setCommitted(false); }
    else { commitToBuild(idea.id); setCommitted(true); }
  };

  const onToggleFavorite = async () => {
    if (!idea || favBusy) return;
    const next = !idea.isFavorite;
    setIdea({ ...idea, isFavorite: next });
    setFavBusy(true);
    try {
      await toggleFavorite(idea.id, next);
    } catch {
      setIdea((cur) => (cur ? { ...cur, isFavorite: !next } : cur));
    } finally {
      setFavBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center text-white/50">
        <LiveBackground />
        Loading…
      </div>
    );
  }
  if (!idea) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 text-white/50">
        <LiveBackground />
        <p>Couldn't find that idea.</p>
        <Button onClick={() => navigate("/app")}>Back to your ideas</Button>
      </div>
    );
  }

  const brandTitle = displayTitle(idea.title);
  const tagline = displayTagline(idea);

  // Pull whatever's already cached for Validate/Strategy/Breakdown/Landing so
  // their rows can show a real line of content instead of a mystery icon —
  // these are cheap localStorage reads (peekX, not loadX), so no async/loading
  // state needed. Falls back to a plain "tap to generate" prompt when nothing's
  // cached yet. Re-read on every render, keyed off refreshKey bumping after a
  // chat-driven patch, so an edit shows up here immediately too.
  const dd = peekDeepDive(idea.id);
  const validation = peekValidation(idea.id);
  const landingCached = !!cachedLandingHTML(idea.id);
  const pitchPreview = dd?.pitch?.[0] ?? "Tap to see your pitch, moat & next move";
  const breakdownPreview = dd?.description?.[0] ?? "Tap to see the full breakdown & monetization";
  const validatePreview = validation?.demand ?? "Tap to check real demand, competition & cost";
  const landingPreview = idea.liveUrl
    ? `Live at ${idea.liveUrl.replace(/^https?:\/\//, "")}`
    : landingCached
      ? "Preview ready — tap to view or deploy"
      : "Not built yet — tap to generate your MVP";
  const journeyPreview = `${journeyDone} of ${MILESTONES.length} milestones proven`;
  const journeyPct = Math.max(4, (journeyDone / MILESTONES.length) * 100);
  const compositeScore = Math.round((idea.score + idea.monetizationPotential + idea.potential) / 3);
  const agentRunCount = loadAgentRuns(idea.id).length;
  const agentPreview = agentRunCount > 0
    ? `${agentRunCount} run${agentRunCount === 1 ? "" : "s"} so far — deploys, emails & drafts posts for you`
    : "Deploys, emails signups & drafts your next post — automatically";

  // The six things you can do with an idea, laid out as a hoverable board —
  // Landing Page leads since it's the thing you actually get. Chat isn't in
  // here: it's always its own pill at the bottom of the page, not one tile
  // among six you'd have to go looking for.
  const NODES: { sheet: SheetId; icon: React.ReactNode; title: string; preview: string; accent: string; barPct?: number }[] = [
    { sheet: "build", icon: <Sparkles size={19} />, title: "Landing Page & Build Kit", preview: landingPreview, accent: BRAND.cyan },
    { sheet: "validate", icon: <ShieldCheck size={19} />, title: "Validate", preview: validatePreview, accent: BRAND.cyan },
    { sheet: "journey", icon: <Flag size={19} />, title: "Build journey", preview: journeyPreview, accent: BRAND.green, barPct: journeyPct },
    { sheet: "strategy", icon: <Layers size={19} />, title: "Strategy", preview: pitchPreview, accent: BRAND.violet },
    { sheet: "breakdown", icon: <FileText size={19} />, title: "Breakdown", preview: breakdownPreview, accent: BRAND.mauve },
    { sheet: "agent", icon: <Zap size={19} />, title: "Romiia Agent", preview: agentPreview, accent: BRAND.blue },
  ];

  return (
    <AppShell activeTab={null}>
      <main
        ref={mainRef}
        className="relative z-10 mx-auto flex min-h-[calc(100svh-150px)] w-full max-w-[1180px] flex-col justify-center px-5 py-4 sm:px-8 sm:py-6 lg:px-12"
      >
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:text-white"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            <ChevronLeft size={16} />
          </button>
          <motion.button
            onClick={onToggleFavorite}
            whileTap={{ scale: 0.9 }}
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.09)" }}
          >
            <Heart size={16} fill={idea.isFavorite ? BRAND.mauve : "none"} color={idea.isFavorite ? BRAND.mauve : "rgba(255,255,255,0.6)"} />
          </motion.button>
        </div>

        {/* A quiet soft-pill eyebrow instead of the old mono "system
           readout" line — warmer, matches the pill badges used elsewhere
           (Landing.tsx's "AI COFOUNDER" tag) instead of a terminal prompt. */}
        <div className="mb-4 max-w-2xl">
          <span
            className="mb-2 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[10.5px] font-semibold tracking-wide text-white/55"
            style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", fontFamily: STUDIO.fontMono }}
          >
            <span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.green }} />
            {`${compositeScore}% ready`}
          </span>
          <h1
            ref={titleRef}
            className="text-[28px] font-semibold leading-[1.08] text-white sm:text-[36px]"
            style={{ fontFamily: STUDIO.fontDisplay, letterSpacing: "-0.015em" }}
          >
            {brandTitle}
          </h1>
          <p ref={taglineRef} className="mt-1.5 line-clamp-1 text-[13.5px] leading-relaxed text-white/55">
            {tagline}
          </p>
        </div>

        {/* Warm two-zone layout — a soft status panel beside a board of
           tappable modules, same bento-tile language as the rest of the
           app (gradient glass, pastel accent glows) instead of a dark
           terminal. Hover still previews with zero clicks, click still
           opens directly — only the visual skin changed. Chat lives
           outside this grid entirely, as its own permanent pill below. */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr] lg:items-stretch">
          <StatusPanel
            idea={idea}
            compositeScore={compositeScore}
            committed={committed}
            onToggle={toggleCommit}
            onExplain={() => setSheet("explain")}
          />
          <ModuleBoard nodes={NODES} activeIdx={activeIdx} onSelect={setActiveIdx} onOpen={(i) => setSheet(NODES[i].sheet)} />
        </div>

        {/* Chat always lives here — a full-width pill anchored under
           everything else, never buried inside the grid you hover through. */}
        <ChatPill onOpen={() => setSheet("chat")} />
      </main>

      {dek && <BuildSheet open={sheet === "build"} onClose={() => setSheet(null)} idea={idea} dek={dek} />}
      <JourneySheet open={sheet === "journey"} onClose={() => { setSheet(null); setJourneyDone(Object.keys(loadProofs(idea.id)).length); }} idea={idea} />
      <ValidateSheet key={refreshKey} open={sheet === "validate"} onClose={() => setSheet(null)} idea={idea} />
      <StrategySheet key={refreshKey} open={sheet === "strategy"} onClose={() => setSheet(null)} idea={idea} />
      <BreakdownSheet key={refreshKey} open={sheet === "breakdown"} onClose={() => setSheet(null)} idea={idea} />
      {dek && user && <AgentSheet open={sheet === "agent"} onClose={() => setSheet(null)} idea={idea} dek={dek} userId={user.id} />}
      {dek && <ChatSheet open={sheet === "chat"} onClose={() => setSheet(null)} idea={idea} dek={dek} onPatch={applyPatch} onOpenBuild={() => setSheet("build")} />}
      <ScoreExplainSheet open={sheet === "explain"} onClose={() => setSheet(null)} idea={idea} />
    </AppShell>
  );
}

/** Generated titles are usually "Brand: catchy phrase" — show just the brand,
 *  matching ResultScreen.displayTitle exactly. */
function displayTitle(title: string): string {
  const m = title.match(/[:—–|]/);
  if (m && m.index !== undefined) {
    const brand = title.slice(0, m.index).trim();
    if (brand) return brand;
  }
  return title;
}

// Real taglines/descriptions are shown in full (wrapped, line-clamped in the
// markup) instead of hard-truncated to N words — an earlier version sliced
// every tagline down to 6 words regardless of length, which chopped normal
// sentences off mid-clause ("...a web tool that lets"). Only the last-resort
// fallback (raw idea description, which can run to a full paragraph) still
// gets shortened, and now ends with an ellipsis instead of a silent cut.
function displayTagline(idea: IdeaContent): string {
  const m = idea.title.match(/[:—–|]/);
  if (m && m.index !== undefined) {
    const after = idea.title.slice(m.index + 1).trim();
    if (after) return after;
  }
  const cleaned = idea.tagline.trim();
  if (cleaned) return cleaned;
  const firstLine = idea.ideaDescription.split(/\n/)[0]?.trim();
  if (!firstLine) return "High-signal idea, instantly.";
  const words = firstLine.split(" ");
  return words.length > 18 ? `${words.slice(0, 18).join(" ")}…` : firstLine;
}

// ---------------------------------------------------------------------------
// ScoreArc — a drawn ring + a counting number, GSAP-driven. The number is
// tweened via a plain JS object + onUpdate (not a DOM-property tween) since
// that's the one technique guaranteed to work the same way across GSAP
// versions, rather than relying on innerText being tween-able directly.
// ---------------------------------------------------------------------------
function ScoreArc({ label, value, accent, delay = 0, size = 92 }: { label: string; value: number; accent: string; delay?: number; size?: number }) {
  const numRef = useRef<HTMLSpanElement>(null);
  const circleRef = useRef<SVGCircleElement>(null);
  const strokeWidth = size >= 100 ? 9 : size >= 80 ? 7 : 5;
  const r = (size - strokeWidth * 1.4) / 2;
  const c = 2 * Math.PI * r;

  useEffect(() => {
    const circle = circleRef.current;
    const num = numRef.current;
    if (!circle || !num) return;
    const target = c - c * (Math.max(0, Math.min(100, value)) / 100);

    if (prefersReducedMotion()) {
      num.textContent = String(value);
      gsap.set(circle, { strokeDasharray: c, strokeDashoffset: target });
      return;
    }

    gsap.set(circle, { strokeDasharray: c, strokeDashoffset: c });
    num.textContent = "0";
    const state = { v: 0 };
    const tl = gsap.timeline({ delay });
    tl.to(circle, { strokeDashoffset: target, duration: 1.1, ease: "power3.out" }, 0);
    tl.to(state, {
      v: value,
      duration: 1.1,
      ease: "power2.out",
      onUpdate: () => { num.textContent = String(Math.round(state.v)); },
    }, 0);

    return () => { tl.kill(); };
  }, [value, delay, c]);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} />
          <circle ref={circleRef} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={accent} strokeWidth={strokeWidth} strokeLinecap="round" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span ref={numRef} className={cn("font-semibold text-white", size >= 100 ? "text-[32px]" : size >= 80 ? "text-[22px]" : "text-[16px]")}>0</span>
        </div>
      </div>
      <span className="font-semibold tracking-[0.12em] text-white/45" style={{ fontFamily: STUDIO.fontMono, fontSize: size >= 80 ? 9.5 : 8 }}>
        {label.toUpperCase()}
      </span>
    </div>
  );
}

/** A soft pastel-tinted meter row — label, thin rounded bar, number — same
 *  warm card language as the rest of the app instead of a glowing HUD
 *  telemetry line. */
function SoftMeter({ label, value, accent }: { label: string; value: number; accent: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-[54px] shrink-0 text-[11px] font-medium text-white/50">{label}</span>
      <span className="relative h-[6px] flex-1 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
        <motion.span
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(0, Math.min(100, value))}%` }}
          transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ background: accent }}
        />
      </span>
      <span className="w-[24px] shrink-0 text-right text-[13px] font-bold text-white">{value}</span>
    </div>
  );
}

/** Committing to an idea is a state, not a one-off click — a labeled switch
 *  rather than a gradient CTA. Warm pastel styling, matching the rest of
 *  the sidebar instead of a squared instrument-panel readout. */
function BuildToggle({ committed, onToggle }: { committed: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      className="flex w-full shrink-0 items-center justify-between gap-3 rounded-2xl px-3.5 py-3 transition-colors"
      style={{
        background: committed ? `${BRAND.green}14` : "rgba(255,255,255,0.035)",
        border: `1px solid ${committed ? `${BRAND.green}35` : "rgba(255,255,255,0.09)"}`,
      }}
    >
      <span className="flex items-center gap-2.5 text-left">
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{ background: committed ? `${BRAND.green}22` : "rgba(255,255,255,0.06)", color: committed ? BRAND.green : "rgba(255,255,255,0.6)" }}
        >
          {committed ? <Check size={15} /> : <Flag size={14} />}
        </span>
        <span>
          <span className="block text-[13px] font-semibold text-white">{committed ? "Building this one" : "Build this one"}</span>
          <span className="block text-[11px] text-white/45">{committed ? "Tap to unmark" : "Start your build journey"}</span>
        </span>
      </span>
      <span
        className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
        style={{ background: committed ? BRAND.green : "rgba(255,255,255,0.15)" }}
      >
        <motion.span
          layout
          transition={{ type: "spring", stiffness: 500, damping: 32 }}
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white"
          style={{ left: committed ? 22 : 2 }}
        />
      </span>
    </button>
  );
}

/** Left-hand zone — readiness gauge, three soft meter bars, and the build
 *  toggle, in the same warm bento-tile card language used everywhere else
 *  in the app (gradient glass + pastel accent glow), not an instrument
 *  panel with corner brackets. */
/** The verdict + reasoning + real citations from idea generation's research
 *  pass (see ideaContent.ts researchIdea/systemPrompt) — the concrete
 *  "yes, and here's exactly how" that research-only idea-validation tools
 *  never give, since they never actually build anything. Collapses to
 *  nothing for ideas generated before this field existed (no field, no
 *  section) instead of showing a broken/empty state. */
function BuildabilityCheck({ idea }: { idea: StoredIdea }) {
  const [open, setOpen] = useState(false);
  if (!idea.buildabilityVerdict) return null;
  const reframed = idea.buildabilityVerdict === "reframed";
  const accent = reframed ? BRAND.cyan : BRAND.green;
  const sources = idea.researchSources ?? [];

  return (
    <div className="rounded-2xl p-3" style={{ background: `${accent}0F`, border: `1px solid ${accent}30` }}>
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: `${accent}22`, color: accent }}>
          {reframed ? <Wand2 size={12} /> : <ShieldCheck size={12} />}
        </span>
        <span className="flex-1 text-[12px] font-semibold text-white">
          {reframed ? "Reframed to be buildable" : "Buildable as-is"}
        </span>
        <ChevronRight size={13} className="shrink-0 text-white/40 transition-transform" style={{ transform: open ? "rotate(90deg)" : "none" }} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <p className="mb-2 mt-2.5 text-[11.5px] leading-relaxed text-white/65">{idea.buildabilityNote}</p>
            {sources.length > 0 && (
              <div className="flex flex-col gap-1 border-t pt-2" style={{ borderColor: `${accent}20` }}>
                <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-white/35">Sources checked</span>
                {sources.map((s) => (
                  <a
                    key={s.url}
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-medium text-white/55 transition-colors hover:text-white"
                  >
                    <span className="truncate">{s.label}</span>
                    <ArrowUpRight size={10} className="shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StatusPanel({
  idea, compositeScore, committed, onToggle, onExplain,
}: {
  idea: StoredIdea; compositeScore: number; committed: boolean; onToggle: () => void; onExplain: () => void;
}) {
  return (
    <div
      className="bento-tile flex flex-col gap-4 rounded-[24px] p-5"
      style={{
        background: "linear-gradient(165deg, rgba(255,255,255,0.05), rgba(255,255,255,0.022))",
        border: "1px solid rgba(255,255,255,0.09)",
        boxShadow: `0 30px 60px -24px ${BRAND.lavender}30, inset 0 1px 0 0 rgba(255,255,255,0.07)`,
      }}
    >
      <span
        className="w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/45"
        style={{ background: "rgba(255,255,255,0.05)", fontFamily: STUDIO.fontMono }}
      >
        Readiness
      </span>

      <div className="flex items-center gap-4">
        <ScoreArc label="Ready" value={compositeScore} accent={BRAND.lavender} delay={0.5} size={72} />
        <div className="flex flex-1 flex-col gap-2.5">
          <SoftMeter label="Demand" value={idea.score} accent={BRAND.lavender} />
          <SoftMeter label="Profit" value={idea.monetizationPotential} accent={BRAND.cyan} />
          <SoftMeter label="Feasible" value={idea.potential} accent={BRAND.green} />
        </div>
      </div>

      <button
        onClick={onExplain}
        className="flex items-center gap-1.5 self-start text-[11px] font-semibold transition-colors hover:text-white"
        style={{ color: `${BRAND.lavender}CC` }}
      >
        <Sparkle size={10} />
        Why these scores?
      </button>

      <BuildabilityCheck idea={idea} />

      <div className="mt-auto pt-1">
        <BuildToggle committed={committed} onToggle={onToggle} />
      </div>
    </div>
  );
}

/** Right-hand zone. Keeps the hover-to-preview, click-to-open interaction
 *  from the previous pass (that part landed — kept as-is), but the visual
 *  skin is now the same warm bento-tile glass as everywhere else instead of
 *  a dark HUD terminal with corner brackets and a neon scanline sweep. All
 *  six modules sit visible in a grid with a one-line hint of their own, so
 *  there's something to read even before you hover; hovering (or
 *  keyboard-focusing) swaps the detail card below with zero clicks, and a
 *  single click on a tile opens it directly. */
function ModuleBoard({
  nodes, activeIdx, onSelect, onOpen,
}: {
  nodes: { icon: React.ReactNode; title: string; preview: string; accent: string; barPct?: number }[];
  activeIdx: number;
  onSelect: (i: number) => void;
  onOpen: (i: number) => void;
}) {
  const active = nodes[activeIdx];

  return (
    <div
      className="bento-tile flex h-full flex-col gap-3 rounded-[24px] p-5 transition-colors duration-300"
      style={{
        background: "linear-gradient(165deg, rgba(255,255,255,0.05), rgba(255,255,255,0.022))",
        border: "1px solid rgba(255,255,255,0.09)",
        boxShadow: `0 30px 60px -24px ${active.accent}30, inset 0 1px 0 0 rgba(255,255,255,0.07)`,
      }}
    >
      <span
        className="w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white/45"
        style={{ background: "rgba(255,255,255,0.05)", fontFamily: STUDIO.fontMono }}
      >
        What you can do
      </span>

      <div className="grid grid-cols-3 gap-2">
        {nodes.map((n, i) => {
          const isActive = i === activeIdx;
          return (
            <button
              key={i}
              onMouseEnter={() => onSelect(i)}
              onFocus={() => onSelect(i)}
              onClick={() => onOpen(i)}
              className="flex flex-col items-start gap-1.5 rounded-2xl p-3 text-left transition-all duration-150"
              style={{
                background: isActive ? `${n.accent}16` : "rgba(255,255,255,0.03)",
                border: `1px solid ${isActive ? `${n.accent}45` : "rgba(255,255,255,0.08)"}`,
                boxShadow: isActive ? `0 14px 28px -16px ${n.accent}55` : "none",
                transform: isActive ? "translateY(-1px)" : "none",
              }}
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-xl [&>svg]:h-[15px] [&>svg]:w-[15px]"
                style={{ background: `${n.accent}22`, color: n.accent }}
              >
                {n.icon}
              </span>
              <span className="line-clamp-1 text-[12.5px] font-semibold leading-tight text-white">{n.title}</span>
              <span className="line-clamp-1 text-[10.5px] leading-tight text-white/40">{n.preview}</span>
            </button>
          );
        })}
      </div>

      {/* Detail card — tracks whichever tile is hovered/focused, no click
         required. */}
      <div
        className="relative min-h-0 flex-1 overflow-hidden rounded-2xl px-4 py-3.5"
        style={{ background: `${active.accent}0D`, border: `1px solid ${active.accent}25` }}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeIdx}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="flex h-full flex-col"
          >
            <div className="flex flex-1 items-start gap-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                style={{ background: `${active.accent}22`, color: active.accent }}
              >
                {active.icon}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-[14px] font-semibold text-white">{active.title}</h3>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-white/55">{active.preview}</p>
              </div>
            </div>

            {typeof active.barPct === "number" && (
              <span className="mt-1.5 block h-[3px] w-full overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.08)" }}>
                <span className="block h-full rounded-full" style={{ width: `${active.barPct}%`, background: active.accent }} />
              </span>
            )}

            <span className="mt-auto self-end pt-1.5 text-[11px] font-semibold" style={{ color: active.accent }}>
              Click to open →
            </span>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Chat's own permanent home — a long full-width pill anchored under the
 *  status panel and module board, always in the same place regardless of
 *  what's hovered above it. Not one tile among several; the one thing on
 *  this page you can always reach without hovering anything first. */
function ChatPill({ onOpen }: { onOpen: () => void }) {
  return (
    <motion.button
      onClick={onOpen}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.99 }}
      className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-full py-3.5 text-[13.5px] font-semibold text-white transition-colors"
      style={{
        background: `linear-gradient(90deg, ${BRAND.lavender}22, ${BRAND.violet}1E)`,
        border: `1px solid ${BRAND.lavender}40`,
        boxShadow: `0 20px 40px -22px ${BRAND.lavender}55, inset 0 1px 0 0 rgba(255,255,255,0.08)`,
      }}
    >
      <MessageCircle size={16} color={BRAND.lavender} />
      Chat with this idea
    </motion.button>
  );
}

// ---------------------------------------------------------------------------
// Build sheet
// ---------------------------------------------------------------------------

// Web port of BuildItView.swift's header copy, now 2 collapsible sections:
// starter-code ("YOUR FULL APP — RUN IT LIVE") and "Your v1 — the core"
// (mvpFeatures numbered list). The former 3rd section, "Paste into your app
// builder", is gone — Romiia builds and runs the real app itself here, so
// sending the founder to paste a prompt into someone else's tool (Lovable/
// Base44/v0) was redundant. The website's single-HTML-page generator stands
// in for iOS's multi-file React pipeline in the "full app" section — same
// section, same copy, honestly simpler engine underneath (documented in
// memory).
function BuildSheet({ open, onClose, idea, dek }: { open: boolean; onClose: () => void; idea: StoredIdea; dek: CryptoKey }) {
  const [kit, setKit] = useState<BuildKit | null>(null);
  const [kitLoading, setKitLoading] = useState(true);

  const [html, setHtml] = useState<string | null>(null);
  const [genCode, setGenCode] = useState(false);
  // Live-streamed text of the app currently being written, Lovable-style —
  // watching real content appear makes the same wall-clock wait feel
  // dramatically faster than a blind spinner. streamRef absorbs every
  // network delta (can fire many times a second); a low-frequency interval
  // copies it into React state so re-renders stay cheap regardless of how
  // chatty the stream is.
  const [streamedText, setStreamedText] = useState("");
  const streamRef = useRef("");
  const streamTimerRef = useRef<number | null>(null);
  const streamBoxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (streamBoxRef.current) streamBoxRef.current.scrollTop = streamBoxRef.current.scrollHeight;
  }, [streamedText]);
  useEffect(() => () => { if (streamTimerRef.current) window.clearInterval(streamTimerRef.current); }, []);
  const [openCode, setOpenCode] = useState(false);
  const [openV1, setOpenV1] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(idea.liveUrl ?? null);
  const [deployNote, setDeployNote] = useState<string | null>(null);
  const [deployNeedsConnect, setDeployNeedsConnect] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const codeTrigger = useAccordionTrigger(openCode);
  const navigate = useNavigate();
  const { subscribed } = useSubscription();
  const { user } = useAuth();

  // "Get paid" — real Stripe Connect status for THIS founder (not per-idea;
  // one connected account covers every idea), plus the price/product name
  // for THIS idea specifically. See stripeConnect.ts / setIdeaPrice's doc
  // comments for why price is a plain server-side column, never something
  // the generated app's own client JS could set.
  const [stripeReady, setStripeReady] = useState(false);
  const [priceInput, setPriceInput] = useState(idea.priceCents != null ? (idea.priceCents / 100).toFixed(2) : "");
  const [productNameInput, setProductNameInput] = useState(idea.productName ?? "");
  const [priceSaving, setPriceSaving] = useState(false);
  const [priceNote, setPriceNote] = useState<string | null>(null);

  useEffect(() => {
    if (!open || kit) return;
    setKitLoading(true);
    loadBuildKit(idea, idea.id)
      .then(setKit)
      .catch(() => setKit(null))
      .finally(() => setKitLoading(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !user) return;
    stripeConnectStatus(user.id).then((s) => setStripeReady(s.connected && s.chargesEnabled));
  }, [open, user]);

  const savePrice = async () => {
    setPriceSaving(true);
    setPriceNote(null);
    try {
      const trimmed = priceInput.trim();
      const cents = trimmed ? Math.round(parseFloat(trimmed) * 100) : NaN;
      if (trimmed && (!Number.isFinite(cents) || cents <= 0)) {
        setPriceNote("Enter a valid price, e.g. 9.99.");
        return;
      }
      await setIdeaPrice(idea.id, trimmed ? cents : null, "usd", productNameInput.trim() || null);
      setPriceNote(trimmed ? "Saved. Checkout in the live app now charges this price for real." : "Checkout turned off for this idea.");
    } catch (err) {
      setPriceNote(err instanceof Error ? err.message : "Couldn't save — try again.");
    } finally {
      setPriceSaving(false);
    }
  };

  const loadCode = async (force = false) => {
    setGenCode(true);
    setError(null);
    streamRef.current = "";
    setStreamedText("");
    if (streamTimerRef.current) window.clearInterval(streamTimerRef.current);
    streamTimerRef.current = window.setInterval(() => setStreamedText(streamRef.current), 90);
    try {
      setHtml(await landingPageHTML(idea, idea.id, dek, force, (full) => { streamRef.current = full; }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the page.");
    } finally {
      if (streamTimerRef.current) { window.clearInterval(streamTimerRef.current); streamTimerRef.current = null; }
      setGenCode(false);
    }
  };

  const toggleCodeSection = () => {
    const willOpen = !openCode;
    setOpenCode(willOpen);
    if (willOpen && !html) loadCode();
  };

  const deployFree = async () => {
    if (!html) return;
    setDeploying(true);
    setDeployNote(null);
    setDeployNeedsConnect(false);
    try {
      // Attribution badge on the deployed site, skipped for subscribed
      // accounts — same free-tier-only pattern Lovable uses on its own
      // "Built with Lovable" badge (see withRomiiaBadge in landingPage.ts).
      const result = await deployToHatchable(withRomiiaBadge(html, { skip: subscribed }), idea.title, idea.id);
      setDeployedUrl(result.url);
      setDeployNote(
        result.isDraft
          ? "Live as a private preview — open it in your Hatchable dashboard and click \"Promote to live\" to make it public."
          : "Live. This link is private to your Hatchable account until you upgrade to a Builder plan and promote it to public.",
      );
    } catch (err) {
      if (err instanceof HatchableNotConnectedError) {
        setDeployNeedsConnect(true);
        setDeployNote(err.message);
      } else {
        setDeployNote(err instanceof Error ? err.message : "Couldn't deploy to Hatchable.");
      }
    } finally {
      setDeploying(false);
    }
  };

  const copyCode = () => {
    if (!html) return;
    navigator.clipboard.writeText(html);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  return (
    <Sheet open={open} onClose={onClose} title="" wide>
      <div className="-mt-2 mb-1 flex flex-col gap-0.5">
        <p className="text-[24px] font-semibold" style={{ backgroundImage: "linear-gradient(90deg, #7EE8FA, #A585A0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          Build It
        </p>
        <p className="text-[12px] font-semibold text-white/60">Ship a real MVP from this idea</p>
      </div>

      <div className="flex flex-col gap-3.5">
        {/* starterCodeSection — "YOUR FULL APP — RUN IT LIVE" */}
        <div className="flex flex-col gap-2.5">
          <button
            ref={codeTrigger.btnRef}
            onClick={() => { codeTrigger.onTap(); toggleCodeSection(); }}
            className="flex items-center justify-between rounded-2xl px-4 py-3.5"
            style={{ background: BRAND.surface, border: "1px solid rgba(255,255,255,0.08)", boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16)" }}
          >
            <span className="text-[12px] font-semibold tracking-wide text-white/70">YOUR FULL APP — RUN IT LIVE</span>
            {genCode ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <ChevronRight ref={codeTrigger.chevronRef} size={13} className="text-white/50" />
            )}
          </button>

          <AnimatedReveal open={openCode}>
            {genCode ? (
              <div className="flex h-[220px] flex-col overflow-hidden rounded-2xl" style={{ background: BRAND.surface, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06)" }}>
                <div className="flex items-center gap-2 px-3.5 py-2.5" style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                  <span className="h-3 w-3 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <p className="text-[12.5px] font-semibold text-white/80">
                    {streamedText ? "Writing your app…" : "Building your app…"}
                  </p>
                  {streamedText.length > 0 && (
                    <span className="ml-auto text-[10.5px] font-medium text-white/35">{streamedText.length.toLocaleString()} chars</span>
                  )}
                </div>
                {/* Live text as the model writes it — watching real content
                    appear (Lovable-style) instead of a blind spinner makes the
                    same wait feel dramatically faster. */}
                <div
                  ref={streamBoxRef}
                  className="flex-1 overflow-y-auto whitespace-pre-wrap break-all px-3.5 py-2 font-mono text-[10px] leading-[1.55] text-white/40"
                >
                  {streamedText || "Connecting…"}
                </div>
              </div>
            ) : !html ? (
              <button
                onClick={() => loadCode()}
                className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                style={{ background: "linear-gradient(90deg, #00D1FF, #7E70B4)" }}
              >
                <Sparkles size={16} />
                Generate the full app
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <SmallButton onClick={() => setShowCode((s) => !s)}>{showCode ? "Preview" : "View code"}</SmallButton>
                  <SmallButton onClick={copyCode}>{copiedCode ? <><Check size={13} className="mr-1 inline" />Copied!</> : <><Copy size={13} className="mr-1 inline" />Copy all files</>}</SmallButton>
                </div>

                {!showCode ? (
                  // Phone-frame the preview — this is an APP, not a web page,
                  // and a bezel makes that read at a glance instead of the
                  // founder having to imagine it on a real device.
                  <div className="flex justify-center" style={{ height: "58vh" }}>
                    <div
                      className="relative flex shrink-0 flex-col rounded-[42px] p-2.5"
                      style={{
                        aspectRatio: "9 / 19.5",
                        height: "100%",
                        background: "#0a0a0f",
                        border: "1px solid rgba(255,255,255,0.14)",
                        boxShadow: "0 24px 60px rgba(0,0,0,0.5), inset 0 1px 0 0 rgba(255,255,255,0.06)",
                      }}
                    >
                      <div className="pointer-events-none absolute left-1/2 top-2.5 z-10 h-[22px] w-[108px] -translate-x-1/2 rounded-full bg-black" />
                      <div className="relative flex-1 overflow-hidden rounded-[30px] bg-white">
                        <iframe title="Runnable app preview" srcDoc={html} className="h-full w-full" sandbox="allow-scripts" />
                      </div>
                    </div>
                  </div>
                ) : (
                  <pre className="max-h-[50vh] overflow-auto rounded-2xl bg-black/40 p-4 text-xs text-white/60" style={{ border: `1px solid ${BRAND.stroke}` }}>
                    {html}
                  </pre>
                )}

                <button
                  onClick={() => {
                    // A blob: URL, not window.open("about:blank")?.document.write(html) — document.write
                    // streams the string through the HTML parser live and, on real (not synthetic)
                    // click events, could intermittently throw a SyntaxError mid-parse on totally valid
                    // generated apps ("Failed to execute 'write' on 'Document': Unexpected identifier"),
                    // leaving the user with a blank tab and no way to see their app. A blob URL loads the
                    // exact same HTML as a normal navigation — no live-parser race, so it's reliable.
                    if (!html) return;
                    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
                    window.open(url, "_blank");
                    setTimeout(() => URL.revokeObjectURL(url), 60_000);
                  }}
                  className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                  style={{ background: "linear-gradient(90deg, #43E97B, #38F9D7)" }}
                >
                  ▶ Run app
                </button>

                <SmallButton onClick={deployFree} disabled={deploying} primary>
                  {deploying ? "Deploying…" : "Deploy with a free domain"}
                </SmallButton>
                {deployedUrl && (
                  <Surface radius={14} className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <a href={deployedUrl} target="_blank" rel="noreferrer" className="truncate text-sm underline" style={{ color: BRAND.cyan }}>
                      {deployedUrl}
                    </a>
                  </Surface>
                )}
                {deployNote && (
                  <p className="text-[12px] font-medium leading-relaxed text-white/55">
                    {deployNote}
                    {deployNeedsConnect && (
                      <>
                        {" "}
                        <button onClick={() => navigate("/app/account")} className="underline" style={{ color: BRAND.cyan }}>
                          Connect Hatchable
                        </button>
                      </>
                    )}
                  </p>
                )}

                {/* Get paid — sets the real, server-authoritative price
                    create-app-checkout charges. Never wired to anything
                    the generated app's own JS could touch (see
                    setIdeaPrice's doc comment). */}
                <Surface radius={16} className="flex flex-col gap-2.5 p-3.5">
                  <div className="flex items-center gap-2">
                    <DollarSign size={14} style={{ color: BRAND.green }} />
                    <p className="text-[13px] font-semibold text-white">Get paid</p>
                  </div>
                  {!stripeReady ? (
                    <p className="text-[12px] font-medium leading-relaxed text-white/55">
                      Connect Stripe to let this app charge real customers — money goes straight to your own account.{" "}
                      <button onClick={() => navigate("/app/account")} className="underline" style={{ color: BRAND.cyan }}>
                        Connect Stripe
                      </button>
                    </p>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <div className="flex flex-1 items-center gap-1.5 rounded-xl px-3 py-2" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.12)" }}>
                          <span className="text-[13px] text-white/50">$</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={priceInput}
                            onChange={(e) => setPriceInput(e.target.value)}
                            placeholder="9.99"
                            className="w-full bg-transparent text-[13px] text-white placeholder:text-white/35 focus:outline-none"
                          />
                        </div>
                        <input
                          type="text"
                          value={productNameInput}
                          onChange={(e) => setProductNameInput(e.target.value)}
                          placeholder="What's being sold"
                          className="flex-[1.4] rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] text-white placeholder:text-white/35"
                          style={{ border: "1px solid rgba(255,255,255,0.12)" }}
                        />
                      </div>
                      <SmallButton onClick={savePrice} disabled={priceSaving} primary>
                        {priceSaving ? "Saving…" : "Save price"}
                      </SmallButton>
                    </>
                  )}
                  {priceNote && <p className="text-[12px] font-medium text-white/60">{priceNote}</p>}
                </Surface>

                <button onClick={() => loadCode(true)} disabled={genCode} className="flex h-10 items-center justify-center gap-1.5 text-[13px] font-semibold text-white/60">
                  ↻ Regenerate
                </button>
              </div>
            )}
          </AnimatedReveal>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {/* "Your v1 — the core" */}
        <Dropdown title="Your v1 — the core" open={openV1} onToggle={() => setOpenV1((o) => !o)}>
          {kitLoading && !kit ? (
            <LoadingRow />
          ) : (
            <div className="flex flex-col gap-2.5">
              {(kit?.mvpFeatures ?? []).slice(0, 7).map((f, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-semibold text-white">{i + 1}</span>
                  <p className="text-[15px] font-medium text-white/90">{f}</p>
                </div>
              ))}
            </div>
          )}
        </Dropdown>
      </div>
    </Sheet>
  );
}

/** Shared GSAP accordion body for the Build It sheet's 3 sections. Keeps
 *  content mounted through the close animation (same mounted-state pattern
 *  as Brand.tsx's Sheet) so it can animate height→0 + fade-out instead of
 *  vanishing instantly, and animates height 0→auto + fade+rise on open —
 *  GSAP core handles animating to "auto" natively. */
function AnimatedReveal({ open, children }: { open: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const wrapRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner || prefersReducedMotion()) {
      setMounted(false);
      return;
    }
    const tl = gsap.timeline({ onComplete: () => setMounted(false) });
    tl.to(inner, { opacity: 0, y: -6, duration: 0.16, ease: "power2.in" }, 0)
      .to(wrap, { height: 0, duration: 0.3, ease: "power3.inOut" }, 0.02);
    return () => { tl.kill(); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !mounted) return;
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    if (prefersReducedMotion()) {
      gsap.set(wrap, { height: "auto" });
      gsap.set(inner, { opacity: 1, y: 0 });
      return;
    }
    gsap.set(wrap, { height: 0, overflow: "hidden" });
    gsap.set(inner, { opacity: 0, y: -8 });
    const tl = gsap.timeline();
    tl.to(wrap, { height: "auto", duration: 0.4, ease: "power3.out" })
      .to(inner, { opacity: 1, y: 0, duration: 0.32, ease: "power2.out" }, 0.1);
    return () => { tl.kill(); };
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <div ref={wrapRef} style={{ overflow: "hidden" }}>
      <div ref={innerRef} className="px-1 pt-2.5">{children}</div>
    </div>
  );
}

/** Chevron rotation + a quick tactile press-bounce on the trigger, shared by
 *  all 3 Build It sections. Replaces the old CSS `rotate-90` transition with
 *  a snappier GSAP spring so opening a section actually feels like a tap. */
function useAccordionTrigger(open: boolean) {
  const chevronRef = useRef<SVGSVGElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!chevronRef.current) return;
    gsap.to(chevronRef.current, {
      rotate: open ? 90 : 0,
      duration: prefersReducedMotion() ? 0 : 0.4,
      ease: "back.out(1.8)",
    });
  }, [open]);

  const onTap = () => {
    if (!btnRef.current || prefersReducedMotion()) return;
    gsap.fromTo(btnRef.current, { scale: 0.98 }, { scale: 1, duration: 0.32, ease: "elastic.out(1, 0.5)" });
  };

  return { chevronRef, btnRef, onTap };
}

function Dropdown({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  const { chevronRef, btnRef, onTap } = useAccordionTrigger(open);
  return (
    <div className="flex flex-col gap-2.5">
      <button
        ref={btnRef}
        onClick={() => { onTap(); onToggle(); }}
        className="flex items-center justify-between rounded-2xl px-4 py-3.5"
        style={{ background: BRAND.surface, border: "1px solid rgba(255,255,255,0.08)", boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16)" }}
      >
        <span className="text-[15px] font-semibold text-white">{title}</span>
        <ChevronRight ref={chevronRef} size={13} className="text-white/50" />
      </button>
      <AnimatedReveal open={open}>{children}</AnimatedReveal>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ValidateSheet — reality check / demand test / real cost. Used to be an
// inline expandable card on the main page; opening it there grew the page
// and forced a scroll, which is exactly what the no-scroll redesign is
// trying to avoid, so it now lives in its own sheet like Strategy/Breakdown.
// ---------------------------------------------------------------------------

function ValidateSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [tab, setTab] = useState<"reality" | "demand" | "cost">("reality");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setResult(await loadValidation(idea, idea.id));
      setLoaded(true);
    } catch {
      // RetryRow lets them try again
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && !loaded && !loading) load();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={open} onClose={onClose} title="Validate" wide>
      <div className="flex flex-col gap-4">
        <p className="-mt-1 text-[12.5px] font-medium text-white/55">Reality check, demand test & real cost</p>

        <div className="flex flex-col gap-3.5 rounded-2xl p-3.5" style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)" }}>
          <PillTabBar
            tabs={[
              { id: "reality", label: "Reality" },
              { id: "demand", label: "Demand" },
              { id: "cost", label: "Cost" },
            ]}
            value={tab}
            onChange={(t) => setTab(t as "reality" | "demand" | "cost")}
          />

          {!result && loading && <LoadingRow />}
          {!result && !loading && <RetryRow onClick={load} />}

          {result && tab === "reality" && (
            <div className="flex flex-col gap-3">
              <FieldLabel icon={<Users size={12} />} color={BRAND.cyan}>Competition</FieldLabel>
              <p className="whitespace-pre-line text-[13px] font-medium text-white/85">{result.competition}</p>
              <FieldLabel icon={<DollarSign size={12} />} color={BRAND.green}>Money path</FieldLabel>
              <p className="text-[13px] font-medium text-white/85">{result.monetization}</p>
              {result.successRate && (
                <>
                  <FieldLabel icon={<ArrowUpRight size={12} />} color={BRAND.cyan}>Success rate</FieldLabel>
                  <p className="text-[13px] font-medium text-white/85">{result.successRate}</p>
                </>
              )}
            </div>
          )}

          {result && tab === "demand" && (
            <div className="flex flex-col gap-3">
              <FieldLabel icon={<Flag size={12} />} color={BRAND.lavender}>Demand</FieldLabel>
              <p className="text-[13px] font-medium text-white/85">{result.demand}</p>
              {result.channel && (
                <div>
                  <FieldLabel icon={<MapPin size={12} />} color="#A44CFF">Test it here</FieldLabel>
                  <a href={result.url || "#"} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold underline" style={{ color: BRAND.cyan }}>
                    {result.channel} <ArrowUpRight size={11} />
                  </a>
                </div>
              )}
              {result.post && (
                <div>
                  <FieldLabel icon={<MessageSquare size={12} />} color={BRAND.lavender}>Post this</FieldLabel>
                  <p className="mt-1 text-[13px] font-medium text-white/90">{result.post}</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(result.post); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? "Copied!" : "Copy post"}
                  </button>
                </div>
              )}
              {result.risks.length > 0 && (
                <div>
                  <FieldLabel icon={<Bookmark size={12} />} color={BRAND.amber}>Risks & real-world impact</FieldLabel>
                  <div className="mt-1 flex flex-col gap-1.5">
                    {result.risks.map((r, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.amber }} />
                        <p className="text-[13px] font-medium text-white/88">{r}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {result && tab === "cost" && (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-white/70">Estimated build cost</span>
                <span className="text-[16px] font-semibold text-white">{result.cost.total || "—"}</span>
              </div>
              {result.cost.items.map((it, i) => (
                <div key={i} className="flex items-start justify-between gap-3 border-t border-white/10 pt-2 first:border-0 first:pt-0">
                  <div>
                    <p className="text-[13px] font-semibold text-white/90">{it.label}</p>
                    <p className="text-[11.5px] text-white/50">{it.note}</p>
                  </div>
                  <span className="shrink-0 text-[13px] font-semibold text-white/85">{it.cost}</span>
                </div>
              ))}
              {result.cost.monthlyTotal && (
                <div className="flex items-baseline justify-between border-t border-white/10 pt-2">
                  <span className="text-[13px] font-semibold text-white/70">Monthly to keep it running</span>
                  <span className="text-[14px] font-semibold text-white">{result.cost.monthlyTotal}</span>
                </div>
              )}
              {result.cost.founderNote && <p className="text-[12.5px] italic text-white/55">{result.cost.founderNote}</p>}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function FieldLabel({ icon, color, children }: { icon: React.ReactNode; color: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span style={{ color }}>{icon}</span>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/60">{children}</span>
    </div>
  );
}
function LoadingRow() {
  return (
    <div className="flex items-center gap-2 py-2">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      <span className="text-[12px] font-semibold text-white/60">Analyzing…</span>
    </div>
  );
}
function RetryRow({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/10 text-[13px] font-semibold text-white">
      Tap to load
    </button>
  );
}

// ---------------------------------------------------------------------------
// Build Journey sheet — phase-grouped, matching BuildJourneySheet.swift
// ---------------------------------------------------------------------------

function JourneySheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [proofs, setProofs] = useState<Record<string, Proof>>(() => loadProofs(idea.id));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [verifying, setVerifying] = useState<Set<string>>(new Set());
  const done = MILESTONES.filter((m) => proofs[m.id] && isValidProof(proofs[m.id].value, m.proof)).length;

  useEffect(() => {
    if (open) {
      const p = loadProofs(idea.id);
      setProofs(p);
      const d: Record<string, string> = {};
      for (const m of MILESTONES) d[m.id] = p[m.id]?.value ?? "";
      setDrafts(d);
    }
  }, [open, idea.id]);

  const markDone = (m: Milestone) => {
    const value = (drafts[m.id] || "").trim();
    if (!isValidProof(value, m.proof)) return;
    setProof(idea.id, m.id, value, proofs[m.id]?.verified ?? false);
    setProofs(loadProofs(idea.id));
    recordActivity();
  };

  const verify = async (m: Milestone) => {
    const value = drafts[m.id] || "";
    if (!value) return;
    setVerifying((s) => new Set(s).add(m.id));
    const ok = await verifyLink(value);
    setProof(idea.id, m.id, value, ok);
    setProofs(loadProofs(idea.id));
    setVerifying((s) => { const n = new Set(s); n.delete(m.id); return n; });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Build journey" wide>
      <div className="flex flex-col gap-1 pb-3">
        <p className="text-[13px] font-semibold text-white/60">
          {done === MILESTONES.length ? "Launched — every step proven 🎉" : `${done} of ${MILESTONES.length} steps proven`}
        </p>
        <div className="mt-2 h-[10px] w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${Math.max(3, (done / MILESTONES.length) * 100)}%`, background: GRADIENTS.success }} />
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {PHASES.map((phase) => (
          <div key={phase} className="flex flex-col gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-white/40">{phase}</p>
            {MILESTONES.filter((m) => m.phase === phase).map((m) => {
              const isDone = !!proofs[m.id] && isValidProof(proofs[m.id].value, m.proof);
              const draft = drafts[m.id] || "";
              const draftValid = isValidProof(draft, m.proof);
              const Icon = MILESTONE_ICONS[m.icon] ?? Circle;
              return (
                <div key={m.id} className="flex flex-col gap-2.5">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={isDone ? { background: GRADIENTS.success } : { background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)" }}
                    >
                      {isDone ? <Check size={13} className="text-black/80" /> : <Icon size={13} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-[15px] font-semibold", isDone ? "text-white/90 line-through decoration-white/40" : "text-white")}>{m.title}</p>
                      <p className="text-[12.5px] text-white/55">{m.detail}</p>
                    </div>
                    <button
                      onClick={() => markDone(m)}
                      disabled={!draftValid}
                      className="shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
                      style={{ background: draftValid ? GRADIENTS.primaryButton : "rgba(255,255,255,0.10)" }}
                    >
                      {isDone ? "Update" : "Mark done"}
                    </button>
                  </div>
                  <Input
                    placeholder={m.proofPrompt}
                    value={draft}
                    onChange={(e) => setDrafts((d) => ({ ...d, [m.id]: e.target.value }))}
                    className="ml-10 w-auto"
                  />
                  {(m.proof === "link" || isDone) && (
                    <div className="ml-10 flex items-center gap-2">
                      {m.proof === "link" && draft && (
                        <button
                          onClick={() => verify(m)}
                          disabled={verifying.has(m.id)}
                          className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-white/85 disabled:opacity-50"
                        >
                          {verifying.has(m.id) ? "Checking…" : "Verify link"}
                        </button>
                      )}
                      {proofs[m.id]?.verified && (
                        <span className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: BRAND.green }}>
                          <Check size={11} /> link confirmed live
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Strategy sheet — Pitch / Moat / Next Move, matching HistoryInsightTabsSheet
// ---------------------------------------------------------------------------

function StrategySheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [tab, setTab] = useState<"pitch" | "moat" | "next">("pitch");
  const [dd, setDd] = useState<DeepDive | null>(null);
  const [loadingDd, setLoadingDd] = useState(false);
  const [move, setMove] = useState<CoPilotMove | null>(null);
  const [loadingMove, setLoadingMove] = useState(false);
  const [momentum, setMomentum] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMomentum(getMomentum(idea.id));
    if (!dd && !loadingDd) {
      setLoadingDd(true);
      loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false));
    }
    if (!move && !loadingMove) {
      setLoadingMove(true);
      loadMove(idea, idea.id).then(setMove).finally(() => setLoadingMove(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const markMoveDone = async () => {
    setLoadingMove(true);
    const next = await completeMoveAndPlanNext(idea, idea.id);
    setMove(next);
    setMomentum(getMomentum(idea.id));
    setLoadingMove(false);
    recordActivity();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Strategy" wide>
      <div className="flex flex-col gap-4">
        <PillTabBar
          tabs={[
            { id: "pitch", label: "Pitch", icon: <Sparkle size={12} /> },
            { id: "moat", label: "Moat", icon: <ShieldCheck size={12} /> },
            { id: "next", label: "Next Move", icon: <Zap size={12} /> },
          ]}
          value={tab}
          onChange={(t) => setTab(t as "pitch" | "moat" | "next")}
        />

        <div className="rounded-2xl p-4" style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)" }}>
          {tab === "next" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Zap size={14} style={{ color: BRAND.blue }} />
                <span className="text-[15px] font-semibold text-white">Do this next</span>
                <span className="flex-1" />
                {momentum > 0 && (
                  <span className="flex items-center gap-1 text-[12px] font-semibold text-white/80">
                    <Flame size={12} style={{ color: BRAND.amber }} /> {momentum} done
                  </span>
                )}
              </div>
              {loadingMove && !move && <LoadingRow />}
              {move && (
                <>
                  <p className="text-[15px] font-semibold text-white">{move.move}</p>
                  <p className="text-[12.5px] text-white/60">{move.why}</p>
                  <div className="rounded-xl bg-white/[0.05] p-3">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">{move.deliverableLabel}</p>
                    <p className="text-[13px] text-white/90">{move.deliverable}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { navigator.clipboard.writeText(move.deliverable); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                      className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      {copied ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={markMoveDone}
                      disabled={loadingMove}
                      className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
                      style={{ background: GRADIENTS.success }}
                    >
                      {loadingMove ? "Planning…" : "Done — plan next"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : loadingDd && !dd ? (
            <LoadingRow />
          ) : dd ? (
            <div className="flex flex-col gap-3.5">
              {(tab === "pitch" ? dd.pitch : dd.moat).map((p, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="mt-2 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.lavender }} />
                  <p className="text-[13.5px] font-medium leading-relaxed text-white/90">{p}</p>
                </div>
              ))}
            </div>
          ) : (
            <RetryRow onClick={() => { setLoadingDd(true); loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false)); }} />
          )}
        </div>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Breakdown sheet — Idea / Monetize, matching HistoryDetailsTabsSheet
// ---------------------------------------------------------------------------

function BreakdownSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [tab, setTab] = useState<"description" | "monetization">("description");
  const [dd, setDd] = useState<DeepDive | null>(null);
  const [loadingDd, setLoadingDd] = useState(false);

  useEffect(() => {
    if (!open || dd || loadingDd) return;
    setLoadingDd(true);
    loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={open} onClose={onClose} title="Idea Breakdown" wide>
      <div className="flex flex-col gap-4">
        <PillTabBar
          tabs={[
            { id: "description", label: "Idea", icon: <Sparkle size={12} /> },
            { id: "monetization", label: "Monetize", icon: <DollarSign size={12} /> },
          ]}
          value={tab}
          onChange={(t) => setTab(t as "description" | "monetization")}
        />
        <div className="rounded-2xl p-4" style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)" }}>
          {loadingDd && !dd && <LoadingRow />}
          {dd && (
            <div className="flex flex-col gap-3.5">
              {(tab === "description" ? dd.description : dd.monetization).map((p, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="mt-2 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.green }} />
                  <p className="text-[13.5px] font-medium leading-relaxed text-white/90">{p}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// ScoreExplainSheet — "Why these scores?" from the hero. Ported from the
// iOS ScoreExplainSheet: reasoning per score plus 2 real companies that
// tried something similar (one near the browser's locale region, one from
// elsewhere) — this existed on iOS but had never actually been built here.
// ---------------------------------------------------------------------------

function ScoreExplainSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [se, setSe] = useState<ScoreExplain | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || se || loading) return;
    setLoading(true);
    loadScoreExplain(idea, idea.id).then(setSe).finally(() => setLoading(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows: { label: string; value: number; accent: string; body?: string }[] = [
    { label: "Demand", value: idea.score, accent: BRAND.lavender, body: se?.demand },
    { label: "Profit", value: idea.monetizationPotential, accent: BRAND.cyan, body: se?.profit },
    { label: "Feasibility", value: idea.potential, accent: BRAND.green, body: se?.feasibility },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Why these scores?" wide>
      {loading && !se && <LoadingRow />}
      {!se && !loading && (
        <RetryRow onClick={() => { setLoading(true); loadScoreExplain(idea, idea.id).then(setSe).finally(() => setLoading(false)); }} />
      )}
      {se && (
        <div className="flex flex-col gap-5">
          {rows.map((r) => (
            <div key={r.label} className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-bold" style={{ background: `${r.accent}22`, color: r.accent }}>
                  {r.value}
                </span>
                <span className="text-[14.5px] font-semibold text-white">{r.label}</span>
              </div>
              <p className="pl-9 text-[13.5px] font-medium leading-relaxed text-white/80">{r.body}</p>
            </div>
          ))}

          {se.examples.length > 0 && (
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-4">
              <p className="text-[11px] font-bold tracking-wide text-white/50">WHO'S TRIED SOMETHING SIMILAR</p>
              {se.examples.map((ex, i) => (
                <Surface key={i} radius={16} className="flex flex-col gap-1 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-semibold text-white">{ex.name}</span>
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-white/60">{ex.country}</span>
                  </div>
                  <p className="text-[12.5px] font-medium leading-relaxed text-white/65">{ex.note}</p>
                </Surface>
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Romiia Agent sheet — copy matched to RomiiaAgentSheet.swift
// ---------------------------------------------------------------------------

function AgentSheet({ open, onClose, idea, dek, userId }: { open: boolean; onClose: () => void; idea: StoredIdea; dek: CryptoKey; userId: string }) {
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<AgentRun[]>(() => loadAgentRuns(idea.id).reverse());
  const [draft, setDraft] = useState<RedditDraft | null>(null);
  const [postingDraft, setPostingDraft] = useState(false);
  const [postedUrl, setPostedUrl] = useState<string | null>(null);
  const navigate = useNavigate();

  const run = async () => {
    setRunning(true);
    setPostedUrl(null);
    try {
      const result = await runAgent(idea, dek, userId);
      setDraft(result.redditDraft);
      setRuns(loadAgentRuns(idea.id).reverse());
    } finally {
      setRunning(false);
    }
  };

  const approveDraft = async () => {
    if (!draft) return;
    setPostingDraft(true);
    try {
      const url = await approveRedditDraft(idea.id, draft);
      setPostedUrl(url);
      setDraft(null);
    } catch (err) {
      setPostedUrl(null);
      alert(err instanceof Error ? err.message : "Couldn't post to Reddit — try again.");
    } finally {
      setPostingDraft(false);
    }
  };

  const last = runs[0];

  return (
    <Sheet open={open} onClose={onClose} title="Romiia Agent">
      <p className="mb-4 -mt-2 truncate text-[12.5px] font-semibold text-white/55">{idea.title}</p>
      <div className="flex flex-col gap-4">
        <Surface radius={18} className="flex flex-col gap-2 p-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} style={{ color: BRAND.blue }} />
            <span className="text-[13.5px] font-semibold text-white">It never fakes proof</span>
          </div>
          <p className="text-[12.5px] font-medium text-white/65">
            Each run builds and deploys your app for real, emails anyone who's signed up on it, drafts a post for
            where your users are (you approve it before anything goes public), and plans your next move. A
            milestone only gets marked done when Romiia can verify it itself. Everything that needs a real person
            — talking to users, revenue, a repeat customer — still needs you.
          </p>
        </Surface>

        <button
          onClick={run}
          disabled={running}
          className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full text-[16px] font-semibold text-white disabled:opacity-60"
          style={{ background: GRADIENTS.agent }}
        >
          {running ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Zap size={16} />}
          {running ? "Working…" : "Run Agent"}
        </button>

        {draft && (
          <Surface radius={18} className="flex flex-col gap-2.5 p-3.5">
            <p className="text-[11px] font-bold tracking-wide" style={{ color: BRAND.amber }}>READY TO POST — REVIEW FIRST</p>
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-semibold text-white/50">Subreddit</label>
              <input
                value={draft.subreddit}
                onChange={(e) => setDraft({ ...draft, subreddit: e.target.value })}
                className="rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] text-white"
                style={{ border: "1px solid rgba(255,255,255,0.12)" }}
              />
              <label className="text-[11px] font-semibold text-white/50">Title</label>
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="rounded-xl bg-white/[0.06] px-3 py-2 text-[13px] text-white"
                style={{ border: "1px solid rgba(255,255,255,0.12)" }}
              />
              <label className="text-[11px] font-semibold text-white/50">Post text</label>
              <Textarea
                value={draft.text}
                onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                className="min-h-[90px] text-[13px]"
              />
            </div>
            <div className="flex gap-2">
              <SmallButton primary onClick={approveDraft} disabled={postingDraft}>
                {postingDraft ? "Posting…" : "Approve & post"}
              </SmallButton>
              <SmallButton onClick={() => setDraft(null)} disabled={postingDraft}>Skip</SmallButton>
            </div>
          </Surface>
        )}

        {postedUrl && (
          <Surface radius={14} className="flex items-center justify-between gap-3 px-3.5 py-3">
            <a href={postedUrl} target="_blank" rel="noreferrer" className="truncate text-sm underline" style={{ color: BRAND.cyan }}>
              {postedUrl}
            </a>
          </Surface>
        )}

        {last?.needsRedditConnect && !draft && (
          <Surface radius={18} className="flex flex-col gap-2 p-3.5">
            <p className="text-[13px] font-medium text-white/70">
              Connect Reddit so the Agent can draft a post for "Post where your users are" —{" "}
              <button onClick={() => navigate("/app/account")} className="underline" style={{ color: BRAND.cyan }}>
                connect it in Account Settings
              </button>.
            </p>
          </Surface>
        )}

        {last && (
          <Surface radius={18} className="flex flex-col gap-2.5 p-3.5">
            <p className="text-[11px] font-bold tracking-wide" style={{ color: BRAND.lavender }}>THIS RUN</p>
            {last.verifiedMilestoneIDs.length === 0 && !last.publishedURL && !last.nextMoveTitle && last.emailsSent === 0 && (
              <p className="text-[13px] font-medium text-white/65">Nothing new to verify or publish yet — check back after you've made progress.</p>
            )}
            {last.verifiedMilestoneIDs.length > 0 && (
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={15} style={{ color: BRAND.green }} className="mt-0.5 shrink-0" />
                <span className="text-[13.5px] font-semibold text-white/92">
                  {last.verifiedMilestoneIDs.includes("b2") ? "Deployed your landing page + v1" : "Put up a landing page"}
                </span>
              </div>
            )}
            {last.publishedURL && (
              <div
                className="flex cursor-pointer items-start gap-2.5"
                onClick={() => navigator.clipboard.writeText(last.publishedURL!)}
              >
                <ArrowUpRight size={15} style={{ color: BRAND.cyan }} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white/92">Live app</p>
                  <p className="truncate text-[11.5px] font-medium text-white/50">{last.publishedURL}</p>
                </div>
              </div>
            )}
            {last.emailsSent > 0 && (
              <div className="flex items-start gap-2.5">
                <Megaphone size={15} style={{ color: BRAND.mauve }} className="mt-0.5 shrink-0" />
                <span className="text-[13.5px] font-semibold text-white/92">
                  Welcomed {last.emailsSent} new signup{last.emailsSent === 1 ? "" : "s"} by email
                </span>
              </div>
            )}
            {last.nextMoveTitle && (
              <div className="flex items-start gap-2.5">
                <Zap size={15} style={{ color: BRAND.amber }} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-semibold text-white/55">Next move:</p>
                  <p className="text-[13.5px] font-semibold text-white">{last.nextMoveTitle}</p>
                  {last.nextMoveWhy && <p className="text-[12px] font-medium text-white/60">{last.nextMoveWhy}</p>}
                </div>
              </div>
            )}
          </Surface>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold tracking-wide text-white/50">RECENT ACTIVITY</p>
          {runs.length === 0 ? (
            <p className="text-[12.5px] font-medium text-white/50">Run the agent to see what it does here.</p>
          ) : (
            runs.slice(0, 20).map((r, i) => (
              <div key={i} className="flex items-start gap-2.5 py-1">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/15" />
                <div>
                  <p className="text-[11.5px] font-semibold text-white/50">{new Date(r.date).toLocaleString()}</p>
                  <p className="text-[13px] font-medium text-white/85">{summaryLine(r)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Sheet>
  );
}

function summaryLine(run: AgentRun): string {
  const parts: string[] = [];
  if (run.verifiedMilestoneIDs.length > 0) parts.push(`Verified ${run.verifiedMilestoneIDs.length} milestone${run.verifiedMilestoneIDs.length === 1 ? "" : "s"}`);
  if (run.publishedURL) parts.push("Deployed app");
  if (run.emailsSent > 0) parts.push(`Emailed ${run.emailsSent} signup${run.emailsSent === 1 ? "" : "s"}`);
  if (run.redditDraft) parts.push("Drafted a Reddit post");
  if (run.nextMoveTitle) parts.push("Planned next move");
  return parts.length ? parts.join(" · ") : "Checked in — no changes yet";
}

// ---------------------------------------------------------------------------
// Chat sheet
// ---------------------------------------------------------------------------

function ChatSheet({
  open, onClose, idea, dek, onPatch, onOpenBuild,
}: {
  open: boolean; onClose: () => void; idea: StoredIdea; dek: CryptoKey; onPatch: (patch: ContentPatch) => Promise<void>; onOpenBuild: () => void;
}) {
  // Lazy-init from localStorage so the conversation survives closing the
  // sheet or reloading the page, then mirror every change back to storage —
  // device-local only, same pattern as landingPage.ts's HTML cache.
  // Fetched once per sheet-mount, not re-fetched per message — mirrors
  // IdeaDetail's own founder-context cache but lives here since ChatSheet is
  // the component that actually calls chatWithIdea (a separate top-level
  // component from IdeaDetail, not nested inside it).
  const { user } = useAuth();
  const [founderCtx, setFounderCtx] = useState("");
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchFounderProfile(user.id).then((p) => {
      if (!cancelled) setFounderCtx(p ? founderPromptContext(p) : "");
    });
    return () => { cancelled = true; };
  }, [user]);

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory(idea.id));
  useEffect(() => {
    setMessages(loadChatHistory(idea.id));
  }, [idea.id]);
  useEffect(() => {
    saveChatHistory(idea.id, messages);
  }, [idea.id, messages]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingWebsiteEdit, setPendingWebsiteEdit] = useState<string | null>(null);
  const [applyingWebsiteEdit, setApplyingWebsiteEdit] = useState(false);
  // Two distinct waiting states, shown one after another instead of a single
  // opaque spinner: "thinking" while the model call is in flight (nothing to
  // show yet), then a word-by-word reveal of the reply once it comes back —
  // the model itself doesn't stream (its output is one JSON object, parsed
  // for target/patch routing before any of it can be shown), so this reveals
  // client-side at reading pace rather than popping the whole answer in at
  // once. See revealReply below.
  const [thinking, setThinking] = useState(false);
  const [streamingReply, setStreamingReply] = useState<string | null>(null);
  // Bumped on every new apply AND on every Dismiss, so a response that
  // finally arrives after the founder already dismissed/moved on is
  // recognized as stale and ignored instead of clobbering fresh state.
  const websiteEditRequestId = useRef(0);
  // Set right after a website edit lands, so there's an unmissable, one-click
  // "go look at it" action instead of a plain sentence buried in the log —
  // the founder shouldn't have to go hunting for Build It themselves.
  const [siteReady, setSiteReady] = useState(false);
  // Auto-scrolls the message log to the bottom whenever the conversation
  // grows in any way a founder would want to keep watching — a new message,
  // the "Agent is thinking" dots appearing, the reply streaming in word by
  // word, or a proposed website edit landing — so hitting Send/Enter always
  // scrolls down to show what's happening next instead of leaving it
  // scrolled to wherever it was, below the fold.
  const chatScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    // rAF so this runs after the DOM has actually grown to its new height
    // (e.g. the thinking dots or a fresh streamed word) — scrolling on the
    // same tick as the state update can still measure the pre-update height.
    const id = requestAnimationFrame(() => { el.scrollTop = el.scrollHeight; });
    return () => cancelAnimationFrame(id);
  }, [messages, thinking, streamingReply, pendingWebsiteEdit, siteReady]);
  // Seconds since the current website-edit Apply started, so the button can
  // show honest progress ("still working, this is normal for a full
  // revamp") instead of a static "Updating…" that reads as frozen after
  // ~15s even when it's genuinely still generating.
  const [applyElapsedSec, setApplyElapsedSec] = useState(0);
  useEffect(() => {
    if (!applyingWebsiteEdit) { setApplyElapsedSec(0); return; }
    const start = Date.now();
    const id = window.setInterval(() => setApplyElapsedSec(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, [applyingWebsiteEdit]);
  // Live streamed progress for the currently-applying website edit — same
  // Lovable-style "watch it write" pattern as the Build It panel, so waiting
  // for an edit doesn't feel like a black box either. editStreamRef absorbs
  // network deltas; a low-frequency interval copies into React state.
  const [editStreamedChars, setEditStreamedChars] = useState(0);
  const editStreamRef = useRef("");
  const editStreamTimerRef = useRef<number | null>(null);
  useEffect(() => () => { if (editStreamTimerRef.current) window.clearInterval(editStreamTimerRef.current); }, []);

  const revealReply = async (text: string) => {
    const tokens = text.split(/(\s+)/).filter((t) => t.length > 0);
    let acc = "";
    setStreamingReply("");
    for (const t of tokens) {
      acc += t;
      setStreamingReply(acc);
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 16 + Math.random() * 26));
    }
    setMessages((m) => [...m, { role: "assistant", content: text }]);
    setStreamingReply(null);
  };

  // Accepts an optional override so starter-prompt chips can set the text
  // and send it in the same click — calling setInput() then send() back to
  // back would race against React's async state update and send whatever
  // was in `input` BEFORE the chip's text landed, not the chip's prompt.
  const send = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;
    setInput("");
    const history = messages;
    setMessages((m) => [...m, { role: "user", content: text }]);
    setSending(true);
    setThinking(true);
    try {
      // Best-effort local peek at what's already generated for this idea —
      // lets the model preserve every untouched Strategy/Breakdown/Validate
      // point and know whether there's a website to edit at all, without an
      // extra network round trip on every single message.
      const res: ChatReply = await chatWithIdea(idea, history, text, {
        strategy: peekDeepDive(idea.id),
        validate: peekValidation(idea.id),
        hasWebsite: cachedLandingHTML(idea.id) !== null,
        founderContext: founderCtx,
        progressContext: buildProgressContext(idea.id),
      });
      setThinking(false);
      if (res.target === "content" && res.patch && Object.keys(res.patch).length) {
        // Content patches (title/tagline/description/Strategy/Breakdown/
        // Validate fields) are cheap, structured, already-parsed data — no
        // reason to stage them behind a raw-JSON "Apply" step the founder
        // has to notice and click. Apply immediately, so "changed the
        // title" in the reply and the title actually changing happen in
        // the same turn instead of the reply confidently claiming a change
        // that's still sitting unapplied in an editable textarea below.
        try {
          // Backstop against the model including a field the founder didn't
          // actually ask for (e.g. "change the tagline" also rewriting the
          // title) — scopePatchToMessage strips anything not named in this
          // turn's message, unless it's a broad/vague "revamp it" request.
          await onPatch(scopePatchToMessage(res.patch, text));
          await revealReply(res.reply);
        } catch (err) {
          await revealReply(
            err instanceof Error ? `That didn't save — ${err.message}` : "That didn't save — try asking again.",
          );
        }
      } else {
        if (res.target === "website" && res.websiteInstruction) {
          setPendingWebsiteEdit(res.websiteInstruction);
          setSiteReady(false); // a fresh edit is proposed — the last "view it" no longer reflects the latest ask
        }
        await revealReply(res.reply);
      }
    } catch (err) {
      console.error("chatWithIdea failed:", err);
      setThinking(false);
      await revealReply("Something went wrong — try again.");
    } finally {
      setSending(false);
    }
  };

  const applyWebsiteEdit = async () => {
    // Reads whatever is currently in the textarea, not a stale copy — so an
    // edit the founder made to the instruction before hitting Apply is what
    // actually gets sent.
    const instruction = pendingWebsiteEdit?.trim();
    if (!instruction) return;
    const myRequestId = ++websiteEditRequestId.current;
    setApplyingWebsiteEdit(true);
    editStreamRef.current = "";
    setEditStreamedChars(0);
    if (editStreamTimerRef.current) window.clearInterval(editStreamTimerRef.current);
    editStreamTimerRef.current = window.setInterval(() => setEditStreamedChars(editStreamRef.current.length), 120);
    try {
      // Editing an already-generated app resends the ENTIRE current document
      // as context on top of the same ~24k-token output budget a fresh
      // generation has — real prefill time a fresh generation (short idea
      // fields, no existing doc) doesn't pay, so edits can legitimately run
      // longer. No artificial cap here beyond aiProxy.ts's own per-call
      // timeout (currently 370s, just under the edge function's real ~400s
      // streaming budget) — a previous version of this code raced the whole
      // call against a shorter 200s ceiling and was killing genuinely-still-
      // working generations before they could finish. Let it run; the
      // per-call timeout is still the real backstop against an actually
      // stalled connection.
      const current = await landingPageHTML(idea, idea.id, dek);
      await editLandingPageHTML(current, idea, idea.id, dek, instruction, (full) => { editStreamRef.current = full; });
      if (websiteEditRequestId.current !== myRequestId) return; // dismissed/superseded while this was in flight
      setPendingWebsiteEdit(null);
      setMessages((m) => [...m, { role: "assistant", content: "Done — your site's updated." }]);
      setSiteReady(true);
    } catch (err) {
      if (websiteEditRequestId.current !== myRequestId) return;
      // Left in place (not cleared) on failure — including a timeout, see
      // aiProxy.ts — so the founder can just hit Apply again (or tweak the
      // instruction first) instead of having to re-ask the whole question.
      setMessages((m) => [...m, { role: "assistant", content: err instanceof Error ? err.message : "Couldn't update the site — try again." }]);
    } finally {
      if (editStreamTimerRef.current) { window.clearInterval(editStreamTimerRef.current); editStreamTimerRef.current = null; }
      if (websiteEditRequestId.current === myRequestId) setApplyingWebsiteEdit(false);
    }
  };

  const dismissWebsiteEdit = () => {
    websiteEditRequestId.current++; // invalidate any in-flight apply so its eventual result is ignored
    setPendingWebsiteEdit(null);
    setApplyingWebsiteEdit(false);
  };

  // A smart, idea-aware first chip that targets the weakest market score —
  // direct port of ChatWithIdea.swift's weakestChip. "Landing copy" is
  // deliberately NOT ported from the iOS chip set: Build It already
  // generates the founder's full landing page copy automatically, so
  // suggesting it here would be the same redundant busywork the founder
  // asked to have removed from Next Move too.
  const weakestChip = (() => {
    const { score: demand, monetizationPotential: profit, potential: feasibility } = idea;
    const lowest = Math.min(demand, profit, feasibility);
    if (lowest === demand) {
      return {
        icon: <TrendingUp size={12} />, label: "Boost demand",
        prompt: `My demand score is ${demand}/100 — the weakest part of this idea. Be honest about why, then give me concrete, prioritized ways to prove and raise real demand.`,
      };
    }
    if (lowest === profit) {
      return {
        icon: <DollarSign size={12} />, label: "Boost profit",
        prompt: `My profit potential is ${profit}/100 — the weakest part of this idea. Be honest about why, then give me concrete ways to make this meaningfully more profitable.`,
      };
    }
    return {
      icon: <Hammer size={12} />, label: "Make it buildable",
      prompt: `My feasibility is ${feasibility}/100 — the weakest part of this idea. Be honest about why, then give me a leaner way to build, launch, and stand out from existing competitors.`,
    };
  })();

  const STARTER_PROMPTS: { icon: React.ReactNode; label: string; prompt: string }[] = [
    { icon: <Zap size={12} />, label: "My one move today", prompt: "Based on my progress, what is the single most important thing I should do today? Give me just one concrete move." },
    weakestChip,
    { icon: <Wand2 size={12} />, label: "Refine the idea", prompt: "Refine and sharpen this idea — make it stronger and more focused." },
    { icon: <Sparkle size={12} />, label: "Brand names", prompt: "Give me 10 brand name ideas for this, with a short tagline for each." },
    { icon: <DollarSign size={12} />, label: "Pricing", prompt: "Suggest a pricing model with concrete price points and tiers for this idea." },
    { icon: <Users size={12} />, label: "Find customers", prompt: "Who exactly is the ideal customer, and where do I find the first 100 of them?" },
    { icon: <TrendingUp size={12} />, label: "Growth plan", prompt: "Give me a 30-day growth plan to get this idea its first users." },
    { icon: <Megaphone size={12} />, label: "Pitch line", prompt: "Write a one-line investor pitch and a 3-sentence elevator pitch for this idea." },
    { icon: <AlertTriangle size={12} />, label: "Spot risks", prompt: "What are the biggest risks with this idea and how do I de-risk each one?" },
    { icon: <Map size={12} />, label: "MVP roadmap", prompt: "Lay out a lean MVP scope and a week-by-week roadmap to launch." },
  ];

  return (
    <Sheet open={open} onClose={onClose} title={`Chat About: ${idea.title}`} wide>
      <div className="flex flex-col gap-3">
        {/* Capped + internally scrollable so the Send button and input stay
            reachable right below it, instead of getting pushed further down
            the sheet's own scroll as the conversation grows. */}
        <div ref={chatScrollRef} className="flex max-h-[62vh] min-h-[220px] flex-col gap-3 overflow-y-auto rounded-2xl p-4" style={{ border: `1px solid ${BRAND.stroke}` }}>
          {messages.length === 0 && <p className="text-sm text-white/45">Ask anything, or tell it what to change — the idea's fields, Strategy, Breakdown, Validate, or the generated website.</p>}
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn("max-w-[85%] rounded-2xl px-4 py-2 text-sm text-white", m.role === "user" ? "self-end" : "self-start bg-white/[0.06]")}
              style={m.role === "user" ? { background: GRADIENTS.primaryButton } : undefined}
            >
              {m.content}
            </div>
          ))}
          {thinking && (
            <div className="flex max-w-[85%] items-center gap-2 self-start rounded-2xl bg-white/[0.06] px-4 py-2.5 text-sm text-white/50">
              Agent is thinking
              <ThinkingDots />
            </div>
          )}
          {streamingReply !== null && (
            <div className="max-w-[85%] self-start rounded-2xl bg-white/[0.06] px-4 py-2 text-sm text-white">
              {streamingReply}
              <span className="ml-0.5 inline-block h-[1em] w-[2px] animate-pulse bg-white/60 align-middle" />
            </div>
          )}
          {pendingWebsiteEdit && (
            <Surface radius={14} className="w-full max-w-xl self-start p-3.5">
              <p className="mb-2 text-xs font-semibold text-white/50">Proposed website change — edit anything before applying</p>
              <textarea
                value={pendingWebsiteEdit}
                onChange={(e) => setPendingWebsiteEdit(e.target.value)}
                spellCheck={false}
                rows={10}
                className="mb-2 max-h-80 w-full resize-y overflow-auto rounded-lg bg-black/30 p-2.5 text-[13px] leading-relaxed text-white/80 outline-none"
                style={{ border: `1px solid ${BRAND.stroke}` }}
              />
              <div className="flex items-center gap-2">
                <SmallButton primary onClick={applyWebsiteEdit} disabled={applyingWebsiteEdit || !pendingWebsiteEdit.trim()}>
                  {applyingWebsiteEdit
                    ? editStreamedChars > 0
                      ? `Writing… ${editStreamedChars.toLocaleString()} chars`
                      : "Updating…"
                    : "Apply"}
                </SmallButton>
                {/* Never disabled — even mid-request, so a hung call always
                    has an escape hatch instead of trapping the founder. */}
                <SmallButton onClick={dismissWebsiteEdit}>Dismiss</SmallButton>
              </div>
              {applyingWebsiteEdit && applyElapsedSec >= 15 && (
                <p className="mt-2 text-xs text-white/45">
                  {editStreamedChars > 0
                    ? "Most edits apply as a fast targeted patch — a full rewrite (shown above) only happens when the change is too broad for that, which takes longer."
                    : applyElapsedSec < 90
                      ? "Editing an existing site takes longer than a fresh build — it's still working."
                      : "Still going — a full revamp of an existing site can take a few minutes. This closes and confirms on its own the moment it's done."}
                </p>
              )}
            </Surface>
          )}
          {siteReady && (
            <Surface radius={14} className="flex w-full max-w-xl items-center justify-between gap-3 self-start p-3.5">
              <p className="text-sm text-white">Your site's updated — you can check it out now.</p>
              <SmallButton
                primary
                onClick={() => { setSiteReady(false); onOpenBuild(); }}
              >
                View site
              </SmallButton>
            </Surface>
          )}
        </div>
        {/* Always-visible row of idea-aware starter prompts right above the
            composer — same placement/behavior as the iOS app's ChatWithIdea
            starterPrompts: tap one and it sends immediately, no extra step. */}
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" style={{ scrollbarWidth: "none" }}>
          {STARTER_PROMPTS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => send(p.prompt)}
              disabled={sending}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-white/85 transition-colors hover:text-white disabled:opacity-40"
              style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${BRAND.stroke}` }}
            >
              <span style={{ color: BRAND.violet }}>{p.icon}</span>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message your idea's cofounder chat…"
            className="min-h-[44px]"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <SmallButton onClick={() => send()} disabled={sending} primary>Send</SmallButton>
        </div>
      </div>
    </Sheet>
  );
}

/** Three dots bouncing in a staggered wave — the "still working on it" cue
 *  shown alongside "Agent is thinking" before any reply text exists yet. */
function ThinkingDots() {
  return (
    <span className="flex items-center gap-1">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-white/50"
          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

function SmallButton({
  children, onClick, disabled, primary,
}: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean; primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      style={primary ? { background: GRADIENTS.primaryButton } : { background: "rgba(255,255,255,0.08)" }}
    >
      {children}
    </button>
  );
}
