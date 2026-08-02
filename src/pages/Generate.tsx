import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, Zap, RefreshCw,
  Scissors, Utensils, Wrench, Coffee, GraduationCap, Cross, ShoppingCart,
  Camera, Dumbbell, PawPrint, Leaf, Music, Home as HomeIcon, ShoppingBag,
  Footprints, Package,
} from "lucide-react";
import gsap from "gsap";
import { useAuth } from "@/hooks/useAuth";
import { generateIdea, saveIdea } from "@/lib/ideaContent";
import { LimitReachedError } from "@/lib/aiProxy";
import { fetchFounderProfile, founderPromptContext } from "@/lib/founderProfile";
import { recordActivity } from "@/lib/streak";
import { proceduralSparks, type Spark } from "@/lib/sparks";
import { AppShell } from "@/components/AppShell";
import { useEntranceStagger, usePressBounce } from "@/components/Brand";
import { BRAND, GRADIENTS } from "@/lib/theme";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// lucide equivalents for the SF Symbols the app's spark bank uses.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ICON_MAP: Record<string, any> = {
  scissors: Scissors,
  utensils: Utensils,
  wrench: Wrench,
  coffee: Coffee,
  "graduation-cap": GraduationCap,
  cross: Cross,
  "shopping-cart": ShoppingCart,
  camera: Camera,
  dumbbell: Dumbbell,
  "paw-print": PawPrint,
  leaf: Leaf,
  music: Music,
  home: HomeIcon,
  "shopping-bag": ShoppingBag,
  footprints: Footprints,
  package: Package,
  sparkles: Sparkles,
};

// A handful of concrete example prompts that cycle through the composer as
// ghost text — the signature moment of this redesign. Not tied to the
// procedural spark bank below (those are tap-to-fill starters); this is
// purely "show, don't tell" texture for what a good prompt looks like,
// styled like the rotating examples in Perplexity/ChatGPT's own composers.
const EXAMPLE_PROMPTS = [
  "A subscription box for local coffee roasters…",
  "An app that splits rent fairly by room size…",
  "A marketplace for unused parking spots…",
  "AI that drafts contractor quotes in minutes…",
  "A shift-swap app for hospital nurses…",
];

function useRotatingText(list: string[], active: boolean, intervalMs = 3200) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active || prefersReducedMotion()) return;
    const id = setInterval(() => setI((n) => (n + 1) % list.length), intervalMs);
    return () => clearInterval(id);
  }, [active, list, intervalMs]);
  return list[i];
}

// Web port of GenerateView.swift's `inputScreen`. Same single freeform
// prompt field (the app passes the SAME string as both "problem" and
// "advantage" to AIService.generateIdea — not two separate fields), same
// title/subtitle copy, same "NEED A SPARK?" tile grid (procedural fallback
// bank — see lib/sparks.ts), same capsule Generate button.
//
// Generating an idea saves it immediately (no separate "Save this idea"
// step) and lands straight on its detail page — that's where Validate,
// Strategy, Breakdown and Build It live, so they're visible the instant an
// idea exists instead of being gated behind a manual save click.
export default function Generate() {
  const { user, dek } = useAuth();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState("");
  const [stage, setStage] = useState<"idle" | "generating" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sparks, setSparks] = useState<Spark[]>(() => proceduralSparks(4));
  const [focused, setFocused] = useState(false);

  const mainRef = useRef<HTMLElement>(null);
  const refreshIconRef = useRef<SVGSVGElement>(null);
  const generateBounce = usePressBounce<HTMLButtonElement>();
  const showGhost = !prompt && !focused;
  const ghostText = useRotatingText(EXAMPLE_PROMPTS, showGhost);
  useEntranceStagger(mainRef, ".gen-reveal", []);
  // Re-stagger just the spark tiles whenever the set changes, independent of
  // the once-on-mount page entrance above.
  useEntranceStagger(mainRef, ".spark-tile", [sparks], { y: 14, duration: 0.4, stagger: 0.045 });

  const refreshSparks = () => {
    if (refreshIconRef.current && !prefersReducedMotion()) {
      gsap.to(refreshIconRef.current, { rotate: "+=180", duration: 0.5, ease: "power2.inOut" });
    }
    const seen = new Set(sparks.map((s) => s.text.toLowerCase()));
    setSparks(proceduralSparks(4, seen));
  };

  const onGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || stage !== "idle") return;
    setError(null);
    setStage("generating");
    try {
      const founder = user ? await fetchFounderProfile(user.id) : null;
      const founderCtx = founder ? founderPromptContext(founder) : "";
      // Same call shape as AIService.generateIdea(problem:advantage:) — the
      // app passes the one freeform prompt as both arguments.
      const result = await generateIdea(trimmed, trimmed, founderCtx);

      if (!user || !dek) {
        throw new Error("Still unlocking your account — try again in a second.");
      }
      setStage("saving");
      const id = await saveIdea(user.id, dek, result);
      recordActivity();
      navigate(`/app/idea/${id}`);
    } catch (err) {
      if (err instanceof LimitReachedError) {
        setError("You've hit today's free-tier limit — try again tomorrow.");
      } else {
        console.error("Generate/save idea failed:", err);
        // Supabase/PostgREST errors are plain objects, not Error instances —
        // read `.message` off them directly so real diagnostics reach the
        // screen instead of a useless generic string.
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err && "message" in err
              ? String((err as { message: unknown }).message)
              : "Couldn't generate an idea. Try again.";
        setError(message);
      }
      setStage("idle");
    }
  };

  const statusText = stage === "generating" ? "Scoring your idea…" : stage === "saving" ? "Saving…" : null;

  return (
    <AppShell activeTab="generate">
      {/* Split hero, not a centered form. Left: headline + the composer
          (input with Generate embedded) + spark cards, single centered
          column. Everything still fits one viewport, nothing to scroll
          for. */}
      <main
        ref={mainRef}
        className="container relative z-10 mx-auto flex min-h-[calc(100svh-150px)] max-w-lg flex-col items-center justify-center px-4 py-6 text-center"
        style={{ gap: "clamp(22px, 4.5vh, 52px)" }}
      >
        {/* Ambient depth behind the whole composition — without this the
            page reads as a tiny card floating in empty black on wide
            viewports. Three soft brand-color blobs, same treatment
            LiveBackground uses elsewhere, just scoped to this screen so it
            has its own presence instead of borrowing a flat void. */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-[0.16]" style={{ background: BRAND.violet, filter: "blur(120px)" }} />
          <div className="absolute left-[20%] top-[30%] h-[320px] w-[320px] rounded-full opacity-[0.14]" style={{ background: BRAND.cyan, filter: "blur(110px)" }} />
          <div className="absolute right-[18%] top-[62%] h-[300px] w-[300px] rounded-full opacity-[0.13]" style={{ background: BRAND.mauve, filter: "blur(100px)" }} />
        </div>

        {/* Whole composition sits on one glass pane — subtle translucency +
            blur so the ambient blobs behind it bleed through softly, instead
            of every piece floating separately on flat black. */}
        <div
          className="gen-reveal flex w-full max-w-lg flex-col items-center gap-[clamp(18px,3.6vh,40px)] rounded-[36px] px-5 py-7 text-center sm:px-8 sm:py-9"
          style={{
            background: "linear-gradient(165deg, rgba(255,255,255,0.055), rgba(255,255,255,0.02))",
            border: "1px solid rgba(255,255,255,0.09)",
            backdropFilter: "blur(28px)",
            WebkitBackdropFilter: "blur(28px)",
            boxShadow: "0 30px 80px rgba(0,0,0,0.35), inset 0 1px 0 0 rgba(255,255,255,0.06)",
          }}
        >
        <div className="flex items-center gap-2.5 rounded-full px-4 py-2" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", backdropFilter: "blur(10px)" }}>
          <img src="/assets/romiia-logo.png" alt="" className="h-6 w-6 rounded-[7px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.16)" }} />
          <span className="text-[11.5px] font-bold uppercase tracking-[0.2em] text-white/55">New venture</span>
        </div>

        {/* Headline is viewport-height-aware (clamp with vh) — scales with
            actual window height instead of a fixed size. Solid color, no
            gradient text. */}
        <h1
          className="max-w-md font-semibold leading-[1.12] tracking-tight text-white"
          style={{ fontSize: "clamp(34px, 5.6vh, 64px)" }}
        >
          What should we <span style={{ color: BRAND.lavender }}>build</span> today?
        </h1>

        <div className="w-full">
          {/* Unified composer — textarea + embedded send button in one
              surface. Solid-color border on focus, no gradient. */}
          <div
            className="relative rounded-[28px] p-[1.5px] transition-colors duration-300 sm:rounded-[32px]"
            style={{
              background: focused ? BRAND.lavender : "rgba(255,255,255,0.14)",
              boxShadow: focused ? `0 20px 60px ${BRAND.violet}40` : "0 16px 40px rgba(0,0,0,0.3)",
            }}
          >
            <div
              className="relative flex items-end gap-3 rounded-[27px] p-4 sm:rounded-[31px] sm:p-5"
              style={{ background: "rgba(20,17,28,0.55)", backdropFilter: "blur(24px)", WebkitBackdropFilter: "blur(24px)" }}
            >
              <div className="relative min-w-0 flex-1 text-left">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onFocus={() => setFocused(true)}
                  onBlur={() => setFocused(false)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      generateBounce.onTap();
                      onGenerate();
                    }
                  }}
                  rows={2}
                  aria-label="Describe your idea"
                  className="relative w-full resize-none bg-transparent text-[16px] font-semibold leading-snug text-white/90 focus:outline-none sm:text-[19px]"
                />
                {showGhost && (
                  <div className="pointer-events-none absolute inset-0 top-[1px] overflow-hidden">
                    <AnimatePresence mode="wait">
                      <motion.span
                        key={ghostText}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                        className="block text-[16px] font-semibold leading-snug text-white/30 sm:text-[19px]"
                      >
                        {ghostText}
                      </motion.span>
                    </AnimatePresence>
                  </div>
                )}
              </div>
              <button
                ref={generateBounce.ref}
                onClick={() => { generateBounce.onTap(); onGenerate(); }}
                disabled={stage !== "idle" || !prompt.trim()}
                aria-label="Generate idea"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition-transform active:scale-90 disabled:opacity-40 sm:h-[52px] sm:w-[52px]"
                style={{ background: GRADIENTS.primaryButton, boxShadow: `0 8px 20px ${BRAND.violet}55` }}
              >
                {stage !== "idle" ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white sm:h-5 sm:w-5" />
                ) : (
                  <Zap size={18} className="sm:h-6 sm:w-6" />
                )}
              </button>
            </div>
          </div>

          <div className="mt-6 min-h-[100px]">
            {statusText ? (
              <p className="flex items-center justify-center gap-2 text-[13px] font-semibold text-white/55 sm:text-[15px]">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                {statusText}
              </p>
            ) : (
              <div>
                {/* Need a spark — a card grid instead of pills. Each card
                    carries a flat color accent stripe down the left edge and
                    an icon badge, stacked over the label, so browsing reads
                    as a small deck of ideas rather than a row of tags. */}
                <div className="mb-3 flex items-center justify-between px-0.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">Need a spark?</span>
                  <button
                    onClick={refreshSparks}
                    className="flex items-center gap-1.5 text-[12px] font-semibold text-white/50 transition-colors hover:text-white/90"
                  >
                    <RefreshCw ref={refreshIconRef} size={12} />
                    Shuffle
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {sparks.map((s) => {
                    const Icon = ICON_MAP[s.icon] ?? Sparkles;
                    return (
                      <motion.button
                        key={s.text}
                        onClick={() => setPrompt(s.text)}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.96 }}
                        transition={{ type: "spring", stiffness: 500, damping: 28 }}
                        className="spark-tile relative flex flex-col items-start gap-2.5 overflow-hidden rounded-2xl py-3 pl-4 pr-3 text-left backdrop-blur-sm"
                        style={{
                          background: `linear-gradient(155deg, ${s.a}16, rgba(255,255,255,0.03))`,
                          border: `1px solid ${s.a}30`,
                        }}
                      >
                        <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: s.a }} />
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl" style={{ background: `linear-gradient(135deg, ${s.a}40, ${s.a}18)` }}>
                          <Icon size={15} style={{ color: s.a }} />
                        </span>
                        <span className="text-[13px] font-semibold leading-snug text-white/85">
                          {s.tagLabel.split(" ").slice(0, 4).join(" ")}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {error && <p className="gen-reveal mt-2 text-[13px] font-medium text-destructive">{error}</p>}
        </div>
        </div>
      </main>
    </AppShell>
  );
}
