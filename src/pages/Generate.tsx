import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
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
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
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

  const mainRef = useRef<HTMLElement>(null);
  const refreshIconRef = useRef<SVGSVGElement>(null);
  const generateBounce = usePressBounce<HTMLButtonElement>();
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

  const buttonLabel = stage === "generating" ? "Generating…" : stage === "saving" ? "Saving…" : "Generate";

  return (
    <AppShell activeTab="generate">
      {/* Whole screen sized to what's actually visible (viewport minus the
          tab bar + AI disclaimer AppShell reserves below) so a first-time
          user sees the input, spark ideas AND the Generate button at once —
          nothing to discover by scrolling. Everything above the button sits
          in one compact block; the button itself is pinned to the bottom of
          that space via mt-auto, in normal flow (no fixed overlay, so it can
          never sit on top of the sparks the way an absolutely-positioned
          dock could on short viewports). */}
      <main
        ref={mainRef}
        className="container relative z-10 mx-auto flex min-h-[calc(100svh-150px)] max-w-lg flex-col px-4 pb-3 pt-6 text-center"
      >
        <div className="flex flex-1 flex-col justify-center gap-4">
          <div className="gen-reveal flex flex-col items-center gap-1">
            <div className="flex items-center gap-2">
              <img src="/assets/romiia-logo.png" alt="" className="h-7 w-7 rounded-[9px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 4px 12px rgba(126,112,180,0.4)" }} />
              <h1 className="text-[23px] font-semibold leading-none tracking-tight text-white sm:text-[26px]">
                <GradientText gradient={GRADIENTS.titleAlt}>Generate</GradientText> your idea
              </h1>
            </div>
            <p className="text-[13px] font-medium text-white/55">Turn your spark into a high-signal idea.</p>
          </div>

          <div
            className="gen-reveal relative w-full overflow-hidden rounded-[26px] p-4"
            style={{
              background: "rgba(255,255,255,0.035)",
              border: "1px solid transparent",
              backgroundImage: `linear-gradient(rgba(20,18,28,1), rgba(20,18,28,1)), linear-gradient(135deg, ${BRAND.lavender}73, ${BRAND.mauve}48)`,
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
            }}
          >
            <div className="pointer-events-none absolute -left-16 -top-16 h-40 w-40 rounded-full opacity-[0.18]" style={{ background: BRAND.lavender, filter: "blur(56px)" }} />
            <div className="relative mb-2.5 flex items-center gap-2 px-1">
              <Sparkles size={17} style={{ color: BRAND.mauve }} />
              <p className="text-[15.5px] font-semibold">
                <GradientText gradient={GRADIENTS.titleAlt}>What do you want to build?</GradientText>
              </p>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Your idea in a sentence..."
              rows={3}
              className="relative w-full resize-none rounded-[20px] bg-black/25 p-4 text-[16px] font-semibold text-white/90 placeholder:text-white/30 focus:outline-none"
              style={{ border: "1px solid rgba(255,255,255,0.10)" }}
            />
          </div>

          <div className="gen-reveal w-full">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[11.5px] font-bold uppercase tracking-[0.14em] text-white/45">Need a spark?</span>
              <button
                onClick={refreshSparks}
                className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90"
                style={{ border: "1px solid rgba(255,255,255,0.16)" }}
              >
                <RefreshCw ref={refreshIconRef} size={11} />
                Refresh
              </button>
            </div>
            {/* A horizontal row instead of a 2×2 grid — every spark tile is
                visible (or clearly continues off-screen) the instant this
                section is in view, instead of costing a second grid row of
                vertical space a first-time user would need to scroll to. */}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sparks.map((s) => {
                const Icon = ICON_MAP[s.icon] ?? Sparkles;
                return (
                  <button
                    key={s.text}
                    onClick={() => setPrompt(s.text)}
                    className="spark-tile flex shrink-0 items-center gap-2 rounded-full bg-white/[0.05] py-2 pl-2 pr-3.5 text-left transition-transform active:scale-[0.96]"
                    style={{ border: "1px solid rgba(255,255,255,0.10)" }}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ background: `${s.a}22` }}>
                      <span style={{ color: s.a }}>
                        <Icon size={14} />
                      </span>
                    </span>
                    <span className="whitespace-nowrap text-[13px] font-semibold text-white/90">
                      {s.tagLabel.split(" ").slice(0, 3).join(" ")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="gen-reveal text-[13px] font-medium text-destructive">{error}</p>}
        </div>

        <button
          ref={generateBounce.ref}
          onClick={() => { generateBounce.onTap(); onGenerate(); }}
          disabled={stage !== "idle" || !prompt.trim()}
          className="gen-reveal mt-4 flex h-[56px] w-full shrink-0 items-center justify-center gap-2.5 rounded-full text-[18px] font-semibold text-white shadow-lg disabled:opacity-50"
          style={{ background: GRADIENTS.primaryButton, boxShadow: `0 10px 26px ${BRAND.violet}55` }}
        >
          <Zap size={18} />
          {buttonLabel}
        </button>
      </main>
    </AppShell>
  );
}
