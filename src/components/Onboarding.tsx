import { useState } from "react";
import { Brain, BarChart3, Flag, Flame } from "lucide-react";
import { LiveBackground } from "@/components/LiveBackground";

// Web port of OnboardingView.swift — same 4 slides verbatim (icons swapped
// for their closest lucide equivalents of the SF Symbols the app uses), shown
// once (gated by localStorage "hasSeenOnboarding", mirroring the app's
// @AppStorage flag) before the rest of the app.
interface Slide {
  icon: typeof Brain;
  accentA: string;
  accentB: string;
  kicker: string;
  title: string;
  body: string;
}

const SLIDES: Slide[] = [
  {
    icon: Brain,
    accentA: "#A79BD0", accentB: "#A585A0",
    kicker: "WELCOME TO ROMIIA",
    title: "Turn a thought into a business",
    body: "That “someone should build this” moment? Describe it in a sentence and Romiia shapes it into a real, ready-to-run idea — tailored to you.",
  },
  {
    icon: BarChart3,
    accentA: "#A79BD0", accentB: "#A585A0",
    kicker: "HONEST SCORES",
    title: "Know if it's worth building",
    body: "Every idea is scored on Demand, Profit and Feasibility — a realist's read, with the real companies who've tried it. Chase the ones that can actually win.",
  },
  {
    icon: Flag,
    accentA: "#7E70B4", accentB: "#43E97B",
    kicker: "COMMIT & BUILD",
    title: "Pick one. Build it for real.",
    body: "Choose a single idea and it becomes your daily home — a proof-based journey from validate to first dollar, where every step needs real proof, not a checkbox.",
  },
  {
    icon: Flame,
    accentA: "#A585A0", accentB: "#A79BD0",
    kicker: "SHOW UP DAILY",
    title: "Momentum that compounds",
    body: "Your pitch, moat, next move, live costs and a working MVP — plus a build streak and smart nudges that keep you shipping until you launch.",
  },
];

export const ONBOARDING_KEY = "hasSeenOnboarding";

export function Onboarding({ onFinish }: { onFinish: () => void }) {
  const [page, setPage] = useState(0);
  const isLast = page === SLIDES.length - 1;
  const slide = SLIDES[page];

  const finish = () => {
    localStorage.setItem(ONBOARDING_KEY, "true");
    onFinish();
  };

  return (
    <div className="relative min-h-screen">
      <LiveBackground />
      <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.25)" }} />
      <div className="relative z-10 flex min-h-screen flex-col">
        <div className="flex h-[30px] items-center justify-end pr-5 pt-2">
          {!isLast && (
            <button onClick={finish} className="text-[15px] font-semibold text-white/60">
              Skip
            </button>
          )}
        </div>

        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <div
            className="mb-10 flex h-[116px] w-[116px] items-center justify-center rounded-[32px]"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: `1.4px solid transparent`,
              backgroundImage: `linear-gradient(rgba(20,18,28,0.4), rgba(20,18,28,0.4)), linear-gradient(90deg, ${slide.accentA}, ${slide.accentB})`,
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
              boxShadow: `0 0 60px ${slide.accentA}55`,
            }}
          >
            <slide.icon size={50} style={{ color: "#fff" }} />
          </div>

          <p className="mb-3.5 text-[13px] font-semibold tracking-[1.5px] text-white/55">{slide.kicker}</p>
          <h1 className="mb-4 max-w-sm text-[30px] font-semibold leading-snug text-white">{slide.title}</h1>
          <p className="max-w-sm text-[16px] font-medium leading-relaxed text-white/72">{slide.body}</p>
        </div>

        <div className="mb-[18px] flex items-center justify-center gap-2">
          {SLIDES.map((_, i) => (
            <div
              key={i}
              className="h-2 rounded-full transition-all"
              style={{ width: i === page ? 26 : 8, background: i === page ? "#fff" : "rgba(255,255,255,0.28)" }}
            />
          ))}
        </div>

        <div className="flex justify-center px-6 pb-9">
          <button
            onClick={() => (isLast ? finish() : setPage((p) => p + 1))}
            className="flex h-[56px] w-full max-w-sm items-center justify-center rounded-3xl text-[19px] font-semibold text-white"
            style={{ background: "linear-gradient(90deg, #7E70B4, #A585A0)" }}
          >
            {isLast ? "Get Started" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
