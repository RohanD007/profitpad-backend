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
      <main ref={mainRef} className="container relative z-10 flex max-w-lg flex-col items-center gap-1 pb-40 pt-8 text-center">
        <div className="gen-reveal flex flex-col items-center gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/assets/romiia-logo.png" alt="" className="h-9 w-9 rounded-[11px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 6px 18px rgba(126,112,180,0.4)" }} />
            <span
              className="text-[24px] font-extrabold leading-none tracking-tight"
              style={{ backgroundImage: "linear-gradient(90deg, #A585A0, #A79BD0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
            >
              Romiia
            </span>
          </div>
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-white/55" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
            <Sparkles size={11} style={{ color: BRAND.mauve }} />
            New venture
          </div>
          <h1 className="text-[42px] font-semibold leading-[1.05] tracking-tight">
            <GradientText gradient={GRADIENTS.titleAlt}>Generate</GradientText>
          </h1>
          <h1 className="text-[42px] font-semibold leading-[1.05] tracking-tight text-white">Your Idea</h1>
          <p className="pt-1 text-[15px] font-semibold text-white/70">Turn your spark into a high-signal idea.</p>
        </div>

        <div className="gen-reveal mt-5 flex items-center gap-2 text-[11px] font-semibold text-white/40">
          <span className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white" style={{ background: `${BRAND.lavender}33` }}>1</span>
            Describe
          </span>
          <span className="h-px w-5 bg-white/15" />
          <span className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white/50" style={{ background: "rgba(255,255,255,0.08)" }}>2</span>
            Score
          </span>
          <span className="h-px w-5 bg-white/15" />
          <span className="flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] text-white/50" style={{ background: "rgba(255,255,255,0.08)" }}>3</span>
            Build
          </span>
        </div>

        <div
          className="gen-reveal relative mt-6 w-full overflow-hidden rounded-[32px] p-5"
          style={{
            background: "rgba(255,255,255,0.035)",
            border: "1px solid transparent",
            backgroundImage: `linear-gradient(rgba(20,18,28,1), rgba(20,18,28,1)), linear-gradient(135deg, ${BRAND.lavender}73, ${BRAND.mauve}48)`,
            backgroundOrigin: "border-box",
            backgroundClip: "padding-box, border-box",
          }}
        >
          <div className="pointer-events-none absolute -left-16 -top-16 h-40 w-40 rounded-full opacity-[0.18]" style={{ background: BRAND.lavender, filter: "blur(56px)" }} />
          <div className="relative mb-3 flex items-center gap-2.5 px-1">
            <Sparkles size={20} style={{ color: BRAND.mauve }} />
            <p className="text-[19px] font-semibold">
              <GradientText gradient={GRADIENTS.titleAlt}>What do you want to build?</GradientText>
            </p>
          </div>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Your idea in a sentence..."
            rows={5}
            className="relative w-full resize-none rounded-[26px] bg-black/25 p-5 text-[18px] font-semibold text-white/90 placeholder:text-white/30 focus:outline-none"
            style={{ border: "1px solid rgba(255,255,255,0.10)" }}
          />
        </div>

        <div className="gen-reveal mt-5 w-full">
          <div className="mb-3.5 flex items-center justify-between px-2">
            <span className="text-[12.5px] font-bold uppercase tracking-[0.14em] text-white/45">Need a spark?</span>
            <button
              onClick={refreshSparks}
              className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold text-white/90"
              style={{ border: "1px solid rgba(255,255,255,0.16)" }}
            >
              <RefreshCw ref={refreshIconRef} size={12} />
              Refresh
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {sparks.map((s) => {
              const Icon = ICON_MAP[s.icon] ?? Sparkles;
              return (
                <button
                  key={s.text}
                  onClick={() => setPrompt(s.text)}
                  className="spark-tile flex items-center gap-3 rounded-2xl bg-white/[0.045] px-3.5 py-4 text-left transition-transform active:scale-[0.97]"
                  style={{ border: "1px solid rgba(255,255,255,0.10)" }}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: `${s.a}22` }}>
                    <span style={{ color: s.a }}>
                      <Icon size={17} />
                    </span>
                  </span>
                  <span className="truncate text-[15px] font-semibold text-white/90">
                    {s.tagLabel.split(" ").slice(0, 3).join(" ")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

      </main>

      {/* Fixed action dock — the primary Generate button stays reachable at
          all times, above the tab bar + AI disclaimer, so it's never hidden
          behind a scroll no matter how much spark/copy content is above it. */}
      <div className="fixed inset-x-0 bottom-[104px] z-20 flex justify-center px-4">
        <div
          className="w-full max-w-lg rounded-[28px] p-2.5"
          style={{ background: "rgba(10,8,16,0.6)", backdropFilter: "blur(18px)", border: "1px solid rgba(255,255,255,0.08)", boxShadow: "0 16px 40px rgba(0,0,0,0.35)" }}
        >
          {error && <p className="px-2 pb-2 text-center text-[13px] font-medium text-destructive">{error}</p>}
          <button
            ref={generateBounce.ref}
            onClick={() => { generateBounce.onTap(); onGenerate(); }}
            disabled={stage !== "idle" || !prompt.trim()}
            className="flex h-[58px] w-full items-center justify-center gap-3 rounded-full text-[19px] font-semibold text-white shadow-lg disabled:opacity-50"
            style={{ background: GRADIENTS.primaryButton, boxShadow: `0 10px 26px ${BRAND.violet}55` }}
          >
            <Zap size={19} />
            {buttonLabel}
          </button>
        </div>
      </div>
    </AppShell>
  );
}
