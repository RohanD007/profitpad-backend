import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles, Zap, RefreshCw, Flame, DollarSign, Hammer,
  Scissors, Utensils, Wrench, Coffee, GraduationCap, Cross, ShoppingCart,
  Camera, Dumbbell, PawPrint, Leaf, Music, Home as HomeIcon, ShoppingBag,
  Footprints, Package,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { generateIdea, saveIdea, type IdeaContent } from "@/lib/ideaContent";
import { LimitReachedError } from "@/lib/aiProxy";
import { fetchFounderProfile, founderPromptContext } from "@/lib/founderProfile";
import { recordActivity } from "@/lib/streak";
import { proceduralSparks, type Spark } from "@/lib/sparks";
import { AppShell } from "@/components/AppShell";
import { GradientText, PrimaryButton, ScoreRow, SecondaryButton, Surface } from "@/components/Brand";
import { BRAND, GRADIENTS, premiumPalette } from "@/lib/theme";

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

// Web port of GenerateView.swift's `inputScreen` + ResultScreen preview. Same
// single freeform prompt field (the app passes the SAME string as both
// "problem" and "advantage" to AIService.generateIdea — not two separate
// fields), same title/subtitle copy, same "NEED A SPARK?" tile grid (procedural
// fallback bank — see lib/sparks.ts), same capsule Generate button.
export default function Generate() {
  const { user, dek } = useAuth();
  const navigate = useNavigate();

  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idea, setIdea] = useState<IdeaContent | null>(null);
  // Not saved yet, so no real styleSeed — a fresh random one still gives the
  // preview a real premiumPalette accent instead of a fixed gradient; the
  // idea gets its permanent seed at save time (lib/ideaContent.ts).
  const [previewSeed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [sparks, setSparks] = useState<Spark[]>(() => proceduralSparks(4));

  const refreshSparks = () => {
    const seen = new Set(sparks.map((s) => s.text.toLowerCase()));
    setSparks(proceduralSparks(4, seen));
  };

  useEffect(() => {
    // Fresh sparks whenever we land back on the input screen.
    if (!idea) refreshSparks();
  }, [idea]); // eslint-disable-line react-hooks/exhaustive-deps

  const onGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;
    setError(null);
    setIdea(null);
    setLoading(true);
    try {
      const founder = user ? await fetchFounderProfile(user.id) : null;
      const founderCtx = founder ? founderPromptContext(founder) : "";
      // Same call shape as AIService.generateIdea(problem:advantage:) — the app
      // passes the one freeform prompt as both arguments.
      const result = await generateIdea(trimmed, trimmed, founderCtx);
      setIdea(result);
    } catch (err) {
      if (err instanceof LimitReachedError) {
        setError("You've hit today's free-tier limit — try again tomorrow.");
      } else {
        setError(err instanceof Error ? err.message : "Couldn't generate an idea. Try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const onSave = async () => {
    if (!idea || !user || !dek) return;
    setSaving(true);
    setError(null);
    try {
      const id = await saveIdea(user.id, dek, idea);
      recordActivity();
      navigate(`/app/idea/${id}`);
    } catch (err) {
      console.error("Save idea failed:", err);
      // Supabase/PostgREST errors are plain objects, not Error instances —
      // read `.message` off them directly so real diagnostics (e.g. "column
      // style_seed does not exist") reach the screen instead of a useless
      // generic string.
      const message =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err && "message" in err
            ? String((err as { message: unknown }).message)
            : "Couldn't save this idea.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  const brandTitle = idea ? splitBrand(idea.title) : "";

  return (
    <AppShell activeTab="generate">
      {!idea && (
        <main className="container relative z-10 flex max-w-lg flex-col items-center gap-1 pb-16 pt-8 text-center">
          <Sparkles size={26} style={{ color: BRAND.mauve }} />
          <h1 className="text-[40px] font-semibold leading-[1.1] tracking-wide">
            <GradientText gradient={GRADIENTS.titleAlt}>Generate</GradientText>
          </h1>
          <h1 className="text-[40px] font-semibold leading-[1.1] tracking-wide text-white">Your Idea</h1>
          <p className="pt-1.5 text-[15px] font-semibold text-white/75">Turn your spark into a high-signal idea.</p>

          <div
            className="mt-6 w-full rounded-[30px] p-4"
            style={{
              background: "rgba(255,255,255,0.035)",
              border: "1px solid transparent",
              backgroundImage: `linear-gradient(rgba(20,18,28,1), rgba(20,18,28,1)), linear-gradient(135deg, ${BRAND.lavender}73, ${BRAND.mauve}48)`,
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
            }}
          >
            <div className="mb-3 flex items-center gap-2.5 px-1">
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
              className="w-full resize-none rounded-[26px] bg-black/25 p-5 text-[18px] font-semibold text-white/90 placeholder:text-white/30 focus:outline-none"
              style={{ border: "1px solid rgba(255,255,255,0.10)" }}
            />
          </div>

          <div className="mt-4 w-full">
            <div className="mb-3.5 flex items-center justify-between px-2">
              <span className="text-[13px] font-semibold tracking-widest text-white/55">NEED A SPARK?</span>
              <button
                onClick={refreshSparks}
                className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12px] font-semibold text-white/90"
                style={{ border: "1px solid rgba(255,255,255,0.16)" }}
              >
                <RefreshCw size={12} />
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
                    className="flex items-center gap-3 rounded-2xl bg-white/[0.045] px-3.5 py-4 text-left"
                    style={{ border: "1px solid rgba(255,255,255,0.10)" }}
                  >
                    <span style={{ color: s.a }}>
                      <Icon size={21} />
                    </span>
                    <span className="truncate text-[15px] font-semibold text-white/90">
                      {s.tagLabel.split(" ").slice(0, 3).join(" ")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="pt-3 text-sm text-destructive">{error}</p>}

          <button
            onClick={onGenerate}
            disabled={loading || !prompt.trim()}
            className="mt-5 flex h-[58px] w-full items-center justify-center gap-3 rounded-full text-[20px] font-semibold text-white shadow-lg disabled:opacity-50"
            style={{ background: GRADIENTS.primaryButton, boxShadow: `0 8px 20px ${BRAND.violet}4D` }}
          >
            <Zap size={19} />
            {loading ? "Generating…" : "Generate"}
          </button>
        </main>
      )}

      {idea && (
        <main className="container relative z-10 flex max-w-lg flex-col gap-3 pb-16 pt-8 animate-fade-in">
          <div className="flex flex-col items-center gap-2 px-3 pb-2 text-center">
            <h1 className="text-[34px] font-semibold leading-tight">
              <GradientText gradient={`linear-gradient(90deg, #fff, ${premiumPalette(previewSeed).b})`}>{brandTitle}</GradientText>
            </h1>
            <p className="max-w-xs text-[16px] font-semibold text-white/90">{idea.tagline}</p>
            <div className="h-[3px] w-[120px] rounded-full opacity-35" style={{ background: `linear-gradient(90deg, ${premiumPalette(previewSeed).a}, ${premiumPalette(previewSeed).d})` }} />
          </div>

          <Surface radius={22} className="flex flex-col gap-2.5 p-[18px]">
            <ScoreRow label="Demand" value={idea.score} icon={<Flame size={11} />} accent={BRAND.lavender} />
            <ScoreRow label="Profit" value={idea.monetizationPotential} icon={<DollarSign size={11} />} accent={BRAND.cyan} />
            <ScoreRow label="Feasibility" value={idea.potential} icon={<Hammer size={11} />} accent={BRAND.green} />
          </Surface>

          <Surface radius={18} className="flex flex-col gap-2 p-4 text-left">
            <p className="text-sm text-white/80">{idea.ideaDescription}</p>
            <p className="pt-1 text-xs font-semibold text-white/50">Next step</p>
            <p className="text-sm text-white/90">{idea.nextStep}</p>
          </Surface>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <PrimaryButton onClick={onSave} disabled={saving}>
            {saving ? "Saving…" : "Save this idea"}
          </PrimaryButton>
          <p className="text-center text-[12px] text-white/40">
            Saving unlocks Validate, Build It, Chat, Build Journey and Romiia Agent for this idea.
          </p>

          <div className="pt-1">
            <SecondaryButton onClick={() => setIdea(null)}>New Idea</SecondaryButton>
          </div>
        </main>
      )}
    </AppShell>
  );
}

function splitBrand(title: string): string {
  const m = title.match(/[:—–|]/);
  if (m && m.index !== undefined) {
    const brand = title.slice(0, m.index).trim();
    if (brand) return brand;
  }
  return title;
}
