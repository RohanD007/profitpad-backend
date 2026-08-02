import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import {
  Sparkles, ChevronRight, ChevronLeft, Layers, FileText, Zap, ShieldCheck,
  MessageCircle, Copy, Flag, Target, MessageSquare, Globe, Hammer,
  Megaphone, Users, DollarSign, Repeat2, Check, Circle, MapPin, ArrowUpRight,
  Bookmark, Sparkle, Heart, Flame,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getIdea, updateIdea, toggleFavorite, type IdeaContent, type StoredIdea } from "@/lib/ideaContent";
import { loadValidation, peekValidation, applyValidatePatch, type ValidationResult } from "@/lib/validate";
import { landingPageHTML, editLandingPageHTML, cachedLandingHTML } from "@/lib/landingPage";
import { deployToHatchable, HatchableNotConnectedError } from "@/lib/hatchable";
import { loadBuildKit, type BuildKit } from "@/lib/buildKit";
import { chatWithIdea, type ChatMessage, type ChatReply, type ContentPatch } from "@/lib/chat";
import { MILESTONES, PHASES, loadProofs, setProof, isValidProof, verifyLink, type Proof, type Milestone } from "@/lib/buildJourney";
import { loadDeepDive, peekDeepDive, applyDeepDivePatch, type DeepDive } from "@/lib/deepDive";
import { loadScoreExplain, type ScoreExplain } from "@/lib/scoreExplain";
import { loadMove, completeMoveAndPlanNext, getMomentum, type CoPilotMove } from "@/lib/copilot";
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

  return (
    <AppShell activeTab={null}>
      <main
        ref={mainRef}
        className="relative z-10 mx-auto flex min-h-[calc(100svh-150px)] w-full max-w-[1040px] flex-col justify-center gap-4 px-5 py-5 sm:px-8 sm:gap-5 lg:px-10"
      >
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate(-1)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 transition-colors hover:text-white"
            style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}
          >
            <ChevronLeft size={16} />
          </button>
          <motion.button
            onClick={onToggleFavorite}
            whileTap={{ scale: 0.9 }}
            className="flex h-9 w-9 items-center justify-center rounded-full"
            style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}
          >
            <Heart size={16} fill={idea.isFavorite ? BRAND.mauve : "none"} color={idea.isFavorite ? BRAND.mauve : "rgba(255,255,255,0.6)"} />
          </motion.button>
        </div>

        {/* Hero band — compact single strip instead of a tall padded card:
           title + tagline on the left, three small score rings on the
           right. Everything below still needs to fit in view, so this
           trades the old airy hero for a denser one. Signature moment
           (headline SplitText rise + counting rings) is unchanged. */}
        <div
          className="relative flex flex-col gap-5 overflow-hidden rounded-[26px] p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6"
          style={{
            background: "rgba(255,255,255,0.05)",
            backdropFilter: "blur(20px)",
            border: "1px solid rgba(255,255,255,0.12)",
            boxShadow: "0 24px 50px rgba(0,0,0,0.4)",
          }}
        >
          <div
            className="pointer-events-none absolute -left-16 -top-24 h-56 w-56 rounded-full opacity-25"
            style={{ background: BRAND.violet, filter: "blur(90px)" }}
          />
          <div className="relative min-w-0 flex-1">
            <h1
              ref={titleRef}
              className="truncate text-[24px] font-semibold leading-[1.14] text-white sm:text-[30px]"
            >
              {brandTitle}
            </h1>
            <p ref={taglineRef} className="mt-1.5 line-clamp-1 text-[13.5px] leading-relaxed text-white/60">
              {tagline}
            </p>
          </div>

          <div className="relative flex shrink-0 items-center gap-4">
            <div className="flex gap-3.5 sm:gap-4">
              <ScoreArc label="Demand" value={idea.score} accent={BRAND.lavender} delay={0.5} size={58} />
              <ScoreArc label="Profit" value={idea.monetizationPotential} accent={BRAND.cyan} delay={0.62} size={58} />
              <ScoreArc label="Feasible" value={idea.potential} accent={BRAND.green} delay={0.74} size={58} />
            </div>
            <button
              onClick={() => setSheet("explain")}
              className="hidden shrink-0 items-center gap-1 text-[11px] font-semibold transition-colors hover:text-white sm:flex"
              style={{ color: `${BRAND.lavender}EB` }}
            >
              <Sparkle size={11} />
              Why?
            </button>
          </div>
        </div>

        {/* Action grid — an asymmetric bento instead of 8 identical
           squares: "Build this one" (the one action that actually matters
           day to day) gets a real 2x2 hero cell, Chat gets a 2x1 wide
           strip, and the remaining 6 tools sit as smaller 1x1 cells around
           them. Placement order below relies on CSS grid auto-flow to land
           exactly in that pattern — see the comment before each tile.
           Validate lives in its own sheet (not inline) so opening it can't
           grow the page past the fold. */}
        <div className="grid grid-cols-4 auto-rows-[86px] gap-2.5 sm:auto-rows-[104px] sm:gap-3">
          {/* row 1-2, col 1-2 — the hero cell */}
          <TileCompact
            size="lg"
            icon={committed ? <Check size={22} /> : <Flag size={20} />}
            label={committed ? "You're building this" : "Build this one"}
            sublabel={committed ? "It's your daily focus on Home — tap to stop" : "Make it your daily focus on Home"}
            accent={BRAND.orange}
            active={committed}
            onClick={toggleCommit}
          />
          {/* row 1, col 3 */}
          <TileCompact
            icon={<Sparkles size={15} />}
            label="Landing Page & Build Kit"
            accent={BRAND.cyan}
            onClick={() => setSheet("build")}
          />
          {/* row 1, col 4 */}
          <TileCompact
            icon={<Zap size={15} />}
            label="Romiia Agent"
            accent={BRAND.blue}
            onClick={() => setSheet("agent")}
          />
          {/* row 2, col 3 */}
          <TileCompact
            icon={<Flag size={15} />}
            label="Build journey"
            badge={`${journeyDone}/${MILESTONES.length}`}
            accent={BRAND.green}
            onClick={() => setSheet("journey")}
          />
          {/* row 2, col 4 */}
          <TileCompact
            icon={<ShieldCheck size={15} />}
            label="Validate"
            accent={BRAND.cyan}
            onClick={() => setSheet("validate")}
          />
          {/* row 3, col 1-2 — wide chat strip */}
          <ChatTile onClick={() => setSheet("chat")} />
          {/* row 3, col 3 */}
          <TileCompact
            icon={<Layers size={15} />}
            label="Strategy"
            accent={BRAND.violet}
            onClick={() => setSheet("strategy")}
          />
          {/* row 3, col 4 */}
          <TileCompact
            icon={<FileText size={15} />}
            label="Breakdown"
            accent={BRAND.mauve}
            onClick={() => setSheet("breakdown")}
          />
        </div>

        <button
          onClick={() => setSheet("explain")}
          className="flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-white/50 transition-colors hover:text-white sm:hidden"
        >
          <Sparkle size={11} />
          Why these scores?
        </button>
      </main>

      {dek && <BuildSheet open={sheet === "build"} onClose={() => setSheet(null)} idea={idea} dek={dek} />}
      <JourneySheet open={sheet === "journey"} onClose={() => { setSheet(null); setJourneyDone(Object.keys(loadProofs(idea.id)).length); }} idea={idea} />
      <ValidateSheet key={refreshKey} open={sheet === "validate"} onClose={() => setSheet(null)} idea={idea} />
      <StrategySheet key={refreshKey} open={sheet === "strategy"} onClose={() => setSheet(null)} idea={idea} />
      <BreakdownSheet key={refreshKey} open={sheet === "breakdown"} onClose={() => setSheet(null)} idea={idea} />
      {dek && user && <AgentSheet open={sheet === "agent"} onClose={() => setSheet(null)} idea={idea} dek={dek} userId={user.id} />}
      {dek && <ChatSheet open={sheet === "chat"} onClose={() => setSheet(null)} idea={idea} dek={dek} onPatch={applyPatch} />}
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
  const strokeWidth = size >= 80 ? 7 : 5;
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
          <span ref={numRef} className={cn("font-semibold text-white", size >= 80 ? "text-[22px]" : "text-[16px]")}>0</span>
        </div>
      </div>
      <span className="font-semibold tracking-[0.12em] text-white/45" style={{ fontFamily: STUDIO.fontMono, fontSize: size >= 80 ? 9.5 : 8 }}>
        {label.toUpperCase()}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// TileCompact — the asymmetric bento cell. Same cursor-glow + subtle 3D tilt
// as before (gsap.quickTo, spring-smooth, no re-render per mousemove), but
// now comes in three sizes so the grid has real hierarchy instead of 8
// identical squares: "lg" (2x2, the one action that matters most —
// Build this one), "wide" (2x1, Chat), and "sm" (1x1, everything else).
// ---------------------------------------------------------------------------
function TileCompact({
  icon, label, sublabel, accent, onClick, active, badge, size = "sm",
}: {
  icon: React.ReactNode;
  label: string;
  sublabel?: string;
  accent: string;
  onClick: () => void;
  active?: boolean;
  badge?: string;
  size?: "sm" | "wide" | "lg";
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  const quickX = useRef<gsap.QuickToFunc | null>(null);
  const quickY = useRef<gsap.QuickToFunc | null>(null);
  const quickRotX = useRef<gsap.QuickToFunc | null>(null);
  const quickRotY = useRef<gsap.QuickToFunc | null>(null);

  useEffect(() => {
    if (!glowRef.current || !ref.current) return;
    gsap.set(glowRef.current, { xPercent: -50, yPercent: -50 });
    gsap.set(ref.current, { transformPerspective: 700 });
    quickX.current = gsap.quickTo(glowRef.current, "x", { duration: 0.45, ease: "power3" });
    quickY.current = gsap.quickTo(glowRef.current, "y", { duration: 0.45, ease: "power3" });
    quickRotX.current = gsap.quickTo(ref.current, "rotateX", { duration: 0.5, ease: "power3" });
    quickRotY.current = gsap.quickTo(ref.current, "rotateY", { duration: 0.5, ease: "power3" });
  }, []);

  const onMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion()) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    quickX.current?.(px);
    quickY.current?.(py);
    quickRotX.current?.((py / r.height - 0.5) * -8);
    quickRotY.current?.((px / r.width - 0.5) * 8);
  };
  const onLeave = () => {
    quickRotX.current?.(0);
    quickRotY.current?.(0);
  };

  const isLg = size === "lg";
  const isWide = size === "wide";

  return (
    <button
      ref={ref}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={cn(
        "bento-tile group relative flex overflow-hidden",
        isLg && "col-span-2 row-span-2 flex-col items-start justify-between rounded-[24px] p-5 text-left",
        isWide && "col-span-2 flex-row items-center gap-3.5 rounded-[20px] p-4 text-left",
        !isLg && !isWide && "aspect-square flex-col items-center justify-center gap-2.5 rounded-[18px] p-2.5 text-center sm:aspect-auto",
      )}
      style={{
        background: `linear-gradient(160deg, ${accent}${active ? "2e" : "1c"}, rgba(255,255,255,0.02))`,
        border: `1px solid ${accent}${active ? "70" : "3a"}`,
        boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.07), 0 ${isLg ? 18 : 10}px ${isLg ? 34 : 22}px -8px ${accent}${isLg ? "40" : "30"}`,
      }}
    >
      <span
        className={cn("pointer-events-none absolute -left-6 -top-8 rounded-full opacity-40 blur-[26px]", isLg ? "h-32 w-32" : "h-20 w-20")}
        style={{ background: accent }}
      />
      <span
        ref={glowRef}
        className="pointer-events-none absolute left-0 top-0 h-[200px] w-[200px] rounded-full opacity-0 blur-[50px] transition-opacity duration-300 group-hover:opacity-40"
        style={{ background: accent }}
      />
      {badge && (
        <span
          className="absolute right-2 top-2 z-10 rounded-full px-1.5 py-[2px] text-[9px] font-bold"
          style={{ background: `${accent}38`, color: "#fff", border: `1px solid ${accent}55` }}
        >
          {badge}
        </span>
      )}

      {isLg ? (
        <>
          <span
            className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: `linear-gradient(135deg, ${accent}60, ${accent}28)`, color: "#fff", boxShadow: `0 6px 18px ${accent}50` }}
          >
            {icon}
          </span>
          <span className="relative z-10">
            <span className="block text-[19px] font-bold leading-tight text-white">{label}</span>
            {sublabel && <span className="mt-1.5 block max-w-[220px] text-[12.5px] font-medium leading-snug text-white/60">{sublabel}</span>}
          </span>
        </>
      ) : isWide ? (
        <>
          <span
            className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: `linear-gradient(135deg, ${accent}55, ${accent}25)`, color: "#fff", boxShadow: `0 4px 14px ${accent}45` }}
          >
            {icon}
          </span>
          <span className="relative z-10 min-w-0">
            <span className="block text-[14px] font-bold leading-tight text-white">{label}</span>
            {sublabel && <span className="block truncate text-[11.5px] font-medium text-white/55">{sublabel}</span>}
          </span>
        </>
      ) : (
        <>
          <span
            className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
            style={{ background: `linear-gradient(135deg, ${accent}55, ${accent}25)`, color: "#fff", boxShadow: `0 4px 14px ${accent}45` }}
          >
            {icon}
          </span>
          <span className="relative z-10 line-clamp-2 text-[11.5px] font-semibold leading-tight text-white">{label}</span>
        </>
      )}
    </button>
  );
}

/** Chat entry — a wide tile with a slow GSAP breathing glow instead of a
 *  static border, so it reads as "open" / alive rather than just another
 *  list item. */
function ChatTile({ onClick }: { onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ref.current || prefersReducedMotion()) return;
    gsap.set(ref.current, { boxShadow: `0 0 0px 0px ${BRAND.lavender}00` });
    const tween = gsap.to(ref.current, {
      boxShadow: `0 0 34px 2px ${BRAND.lavender}40`,
      duration: 1.8,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
    return () => { tween.kill(); };
  }, []);

  return (
    <button
      ref={ref}
      onClick={onClick}
      className="bento-tile relative col-span-2 flex flex-row items-center gap-3.5 overflow-hidden rounded-[20px] p-4 text-left text-[14px] font-bold text-white"
      style={{
        background: `linear-gradient(160deg, ${BRAND.lavender}1c, rgba(255,255,255,0.02))`,
        border: `1px solid ${BRAND.lavender}3a`,
        boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.07), 0 10px 22px -8px ${BRAND.lavender}30`,
      }}
    >
      <span className="pointer-events-none absolute -left-6 -top-8 h-20 w-20 rounded-full opacity-40 blur-[26px]" style={{ background: BRAND.lavender }} />
      <span
        className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        style={{ background: `linear-gradient(135deg, ${BRAND.lavender}55, ${BRAND.lavender}25)`, color: "#fff", boxShadow: `0 4px 14px ${BRAND.lavender}45` }}
      >
        <MessageCircle size={16} />
      </span>
      <span className="relative z-10 flex flex-col">
        Chat with this idea
        <span className="text-[11.5px] font-medium text-white/55">Ask anything, edit the idea live</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Build sheet
// ---------------------------------------------------------------------------

// Web port of BuildItView.swift — same header copy, same 3 collapsible
// sections in the same order: starter-code ("YOUR FULL APP — RUN IT LIVE"),
// "Your v1 — the core" (mvpFeatures numbered list), "Paste into your app
// builder" (builderPrompt + Copy + Lovable/Base44/v0 links). The website's
// simpler single-HTML-page generator stands in for iOS's multi-file React
// pipeline in the "full app" section — same section, same copy, honestly
// simpler engine underneath (documented in memory).
function BuildSheet({ open, onClose, idea, dek }: { open: boolean; onClose: () => void; idea: StoredIdea; dek: CryptoKey }) {
  const [kit, setKit] = useState<BuildKit | null>(null);
  const [kitLoading, setKitLoading] = useState(true);

  const [html, setHtml] = useState<string | null>(null);
  const [genCode, setGenCode] = useState(false);
  const [openCode, setOpenCode] = useState(false);
  const [openV1, setOpenV1] = useState(false);
  const [openPrompt, setOpenPrompt] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [deployedUrl, setDeployedUrl] = useState<string | null>(idea.liveUrl ?? null);
  const [deployNote, setDeployNote] = useState<string | null>(null);
  const [deployNeedsConnect, setDeployNeedsConnect] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const codeTrigger = useAccordionTrigger(openCode);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open || kit) return;
    setKitLoading(true);
    loadBuildKit(idea, idea.id)
      .then(setKit)
      .catch(() => setKit(null))
      .finally(() => setKitLoading(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCode = async (force = false) => {
    setGenCode(true);
    setError(null);
    try {
      setHtml(await landingPageHTML(idea, idea.id, dek, force));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the page.");
    } finally {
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
      const result = await deployToHatchable(html, idea.title, idea.id);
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

  const copyPrompt = () => {
    if (!kit?.builderPrompt) return;
    navigator.clipboard.writeText(kit.builderPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1600);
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
              <div className="flex h-[220px] flex-col items-center justify-center gap-3 rounded-2xl text-center" style={{ background: BRAND.surface, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06)" }}>
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <p className="text-[15px] font-semibold text-white/88">Building your app…</p>
                <p className="max-w-xs text-[12px] font-medium text-white/50">Give it a few seconds — writing a complete, working app.</p>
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
                  <div className="overflow-hidden rounded-2xl" style={{ height: "50vh", border: `1px solid ${BRAND.stroke}` }}>
                    <iframe title="Runnable app preview" srcDoc={html} className="h-full w-full bg-white" sandbox="allow-scripts" />
                  </div>
                ) : (
                  <pre className="max-h-[50vh] overflow-auto rounded-2xl bg-black/40 p-4 text-xs text-white/60" style={{ border: `1px solid ${BRAND.stroke}` }}>
                    {html}
                  </pre>
                )}

                <button
                  onClick={() => window.open("about:blank", "_blank")?.document.write(html)}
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

        {/* "Paste into your app builder" */}
        <Dropdown title="Paste into your app builder" open={openPrompt} onToggle={() => setOpenPrompt((o) => !o)}>
          {kitLoading && !kit ? (
            <LoadingRow />
          ) : (
            <div className="flex flex-col gap-3">
              <p className="whitespace-pre-line rounded-2xl bg-black/30 p-3.5 text-[14px] text-white/86" style={{ border: "1px solid rgba(255,255,255,0.10)" }}>
                {kit?.builderPrompt || "Couldn't build a prompt right now."}
              </p>
              <button
                onClick={copyPrompt}
                className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                style={{ background: GRADIENTS.primaryButton }}
              >
                {copiedPrompt ? <Check size={16} /> : <Copy size={16} />}
                {copiedPrompt ? "Copied!" : "Copy build prompt"}
              </button>
              <div className="flex gap-2.5">
                {[["Lovable", "https://lovable.dev"], ["Base44", "https://base44.com"], ["v0", "https://v0.dev"]].map(([name, url]) => (
                  <a key={name} href={url} target="_blank" rel="noreferrer" className="flex-1 rounded-full py-2 text-center text-[13px] font-semibold text-white/85" style={{ background: "rgba(255,255,255,0.08)" }}>
                    {name}
                  </a>
                ))}
              </div>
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
  open, onClose, idea, dek, onPatch,
}: {
  open: boolean; onClose: () => void; idea: StoredIdea; dek: CryptoKey; onPatch: (patch: ContentPatch) => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingPatch, setPendingPatch] = useState<ContentPatch | null>(null);
  const [pendingWebsiteEdit, setPendingWebsiteEdit] = useState<string | null>(null);
  const [applyingWebsiteEdit, setApplyingWebsiteEdit] = useState(false);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    const history = messages;
    setMessages((m) => [...m, { role: "user", content: text }]);
    setSending(true);
    try {
      // Best-effort local peek at what's already generated for this idea —
      // lets the model preserve every untouched Strategy/Breakdown/Validate
      // point and know whether there's a website to edit at all, without an
      // extra network round trip on every single message.
      const res: ChatReply = await chatWithIdea(idea, history, text, {
        strategy: peekDeepDive(idea.id),
        validate: peekValidation(idea.id),
        hasWebsite: cachedLandingHTML(idea.id) !== null,
      });
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      if (res.target === "content" && res.patch && Object.keys(res.patch).length) {
        setPendingPatch(res.patch);
      } else if (res.target === "website" && res.websiteInstruction) {
        setPendingWebsiteEdit(res.websiteInstruction);
      }
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Something went wrong — try again." }]);
    } finally {
      setSending(false);
    }
  };

  const applyWebsiteEdit = async () => {
    if (!pendingWebsiteEdit) return;
    setApplyingWebsiteEdit(true);
    try {
      const current = await landingPageHTML(idea, idea.id, dek);
      await editLandingPageHTML(current, idea, idea.id, dek, pendingWebsiteEdit);
      setPendingWebsiteEdit(null);
      setMessages((m) => [...m, { role: "assistant", content: "Done — open Build It to see the updated site." }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", content: err instanceof Error ? err.message : "Couldn't update the site — try again." }]);
    } finally {
      setApplyingWebsiteEdit(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Chat About: ${idea.title}`} wide>
      <div className="flex flex-col gap-3">
        {/* Capped + internally scrollable so the Send button and input stay
            reachable right below it, instead of getting pushed further down
            the sheet's own scroll as the conversation grows. */}
        <div className="flex max-h-[45vh] min-h-[220px] flex-col gap-3 overflow-y-auto rounded-2xl p-4" style={{ border: `1px solid ${BRAND.stroke}` }}>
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
          {pendingPatch && (
            <Surface radius={14} className="self-start p-3.5">
              <p className="mb-2 text-xs font-semibold text-white/50">Proposed change</p>
              <pre className="mb-2 max-w-md overflow-auto text-xs text-white/70">{JSON.stringify(pendingPatch, null, 2)}</pre>
              <div className="flex gap-2">
                <SmallButton primary onClick={async () => { await onPatch(pendingPatch); setPendingPatch(null); }}>Apply</SmallButton>
                <SmallButton onClick={() => setPendingPatch(null)}>Dismiss</SmallButton>
              </div>
            </Surface>
          )}
          {pendingWebsiteEdit && (
            <Surface radius={14} className="self-start p-3.5">
              <p className="mb-2 text-xs font-semibold text-white/50">Proposed website change</p>
              <p className="mb-2 max-w-md text-xs text-white/70">{pendingWebsiteEdit}</p>
              <div className="flex gap-2">
                <SmallButton primary onClick={applyWebsiteEdit} disabled={applyingWebsiteEdit}>
                  {applyingWebsiteEdit ? "Updating…" : "Apply"}
                </SmallButton>
                <SmallButton onClick={() => setPendingWebsiteEdit(null)} disabled={applyingWebsiteEdit}>Dismiss</SmallButton>
              </div>
            </Surface>
          )}
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message your idea's cofounder chat…"
            className="min-h-[44px]"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <SmallButton onClick={send} disabled={sending} primary>Send</SmallButton>
        </div>
      </div>
    </Sheet>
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
