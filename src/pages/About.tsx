import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Sparkles, Globe2, LayoutTemplate, CloudCog, Star, Share2, ChevronRight } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";

// Verbatim port of AboutRomiiaView.swift (mission copy, 4 feature rows, Rate/Share).
const FEATURES = [
  { icon: Sparkles, colors: ["#A79BD0", "#A585A0"], title: "AI idea generation", subtitle: "Investor ready concepts built from your problem and edge" },
  { icon: Globe2, colors: ["#7EE8FA", "#7E70B4"], title: "Built for your region", subtitle: "Ideas tuned to your local market and culture" },
  { icon: LayoutTemplate, colors: ["#43E97B", "#38F9D7"], title: "Instant landing pages", subtitle: "A unique, polished site generated for every idea" },
  { icon: CloudCog, colors: ["#C0B0DE", "#A585A0"], title: "Synced everywhere", subtitle: "Your ideas follow you to any device you sign in on" },
];

export default function About() {
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const shareBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".about-reveal", []);

  const shareApp = async () => {
    const text = "Check out Romiia — it turns your ideas into real businesses with AI.";
    if (navigator.share) {
      try { await navigator.share({ text, url: window.location.origin }); } catch { /* user cancelled */ }
    } else {
      await navigator.clipboard.writeText(`${text} ${window.location.origin}`);
    }
  };

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6">
        <button onClick={() => navigate("/app/profile")} className="about-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={18} />
        </button>
        <span className="about-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">The mission</span>
        <h1 className="about-reveal mb-6 text-[32px] font-semibold tracking-tight">
          <GradientText gradient="linear-gradient(90deg, #A79BD0, #A585A0)">About Romiia</GradientText>
        </h1>

        <section className="about-reveal mb-6 rounded-2xl bg-white/[0.05] p-4" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
          <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-white/50">Our Mission</p>
          <p className="text-[15px] leading-relaxed text-white/85">
            Got an idea? Romiia turns it into a real business. Tell us the problem you're chasing and what gives you an edge,
            then watch it become a validated concept with a polished landing page to match, tuned to your market. Built for
            builders who move fast.
          </p>
        </section>

        <section className="about-reveal mb-6 rounded-2xl bg-white/[0.05] p-4" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
          <p className="mb-4 text-[13px] font-semibold uppercase tracking-wide text-white/50">What you can do</p>
          <div className="flex flex-col gap-4">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex items-center gap-3.5">
                <div className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, ${f.colors[0]}, ${f.colors[1]})` }}>
                  <f.icon size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-white">{f.title}</p>
                  <p className="text-[12.5px] font-medium text-white/65">{f.subtitle}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="about-reveal mb-6 rounded-2xl bg-white/[0.05] p-4" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
          <p className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-white/50">Spread the word</p>
          <div className="flex flex-col gap-1">
            <a href="https://apps.apple.com/" target="_blank" rel="noreferrer" className="flex items-center gap-3.5 py-2.5">
              <Star size={18} className="text-yellow-400" />
              <span className="flex-1 text-[16px] font-semibold text-white">Rate Romiia</span>
              <ChevronRight size={14} className="text-white/25" />
            </a>
            <button
              ref={shareBounce.ref}
              onClick={() => { shareBounce.onTap(); shareApp(); }}
              className="flex items-center gap-3.5 py-2.5 text-left"
            >
              <Share2 size={18} className="text-white" />
              <span className="flex-1 text-[16px] font-semibold text-white">Share Romiia</span>
              <ChevronRight size={14} className="text-white/25" />
            </button>
          </div>
        </section>

        <div className="about-reveal pb-10 pt-2 text-center">
          <p className="text-[13px] font-medium text-white/55">Web v0.1</p>
          <p className="mt-1 text-[12px] text-white/40">Made with ♥ for builders</p>
        </div>
      </main>
    </AppShell>
  );
}
