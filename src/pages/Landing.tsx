import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { Lightbulb, ShieldCheck, Hammer, Sparkles, Globe2, MessageCircle, ArrowRight } from "lucide-react";
import { LiveBackground } from "@/components/LiveBackground";
import { GradientText, ScoreSnapshot, PrimaryButton, SecondaryButton } from "@/components/Brand";
import { BRAND, STUDIO, GRADIENTS } from "@/lib/theme";

gsap.registerPlugin(ScrollTrigger, SplitText);

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Fades + rises the direct children matching `selector` in once the
 *  container scrolls into view — GSAP's ScrollTrigger doing what
 *  motion-primitives' AnimatedGroup does on mount, but genuinely tied to
 *  scroll position instead of firing the moment the page loads regardless
 *  of whether the section is anywhere near the viewport. */
function useScrollReveal<T extends HTMLElement>(itemSelector: string) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items = el.querySelectorAll<HTMLElement>(itemSelector);
    if (items.length === 0) return;
    if (prefersReducedMotion()) {
      gsap.set(items, { opacity: 1, y: 0 });
      return;
    }
    gsap.set(items, { opacity: 0, y: 26 });
    const tween = gsap.to(items, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: 0.09,
      scrollTrigger: { trigger: el, start: "top 82%", once: true },
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [itemSelector]);
  return ref;
}

// ---------------------------------------------------------------------------
// Signature element: the hero doesn't illustrate the product, it performs it.
// A cycling set of real-shaped ideas run through the exact ScoreSnapshot
// component the product itself uses — so "describe an idea, get a real
// score" is dramatized directly instead of described in a bullet point.
// ---------------------------------------------------------------------------
const DEMO_IDEAS = [
  {
    title: "Bookkeeping copilot for solo landlords",
    tagline: "Auto-sorts rent, repairs and mortgage interest onto Schedule E.",
    demand: 82,
    profit: 74,
    feasibility: 88,
  },
  {
    title: "Shift-swap marketplace for nurses",
    tagline: "Matches credentials automatically so swaps clear compliance.",
    demand: 76,
    profit: 68,
    feasibility: 71,
  },
  {
    title: "Reorder forecasting for coffee roasters",
    tagline: "Predicts green bean reorder points from roast batch history.",
    demand: 69,
    profit: 79,
    feasibility: 83,
  },
];

function HeroScoreDemo() {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    const id = setInterval(() => setI((n) => (n + 1) % DEMO_IDEAS.length), 4200);
    return () => clearInterval(id);
  }, []);

  const idea = DEMO_IDEAS[i];

  return (
    <div
      className="relative w-full max-w-[420px] rounded-[28px] p-5"
      style={{ background: "rgba(255,255,255,0.05)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 30px 60px rgba(0,0,0,0.45)" }}
    >
      <div className="mb-4 flex items-center justify-between">
        <span
          className="text-[10.5px] font-semibold tracking-[0.16em]"
          style={{ fontFamily: STUDIO.fontMono, color: "rgba(255,255,255,0.45)" }}
        >
          YOUR IDEA, SCORED
        </span>
        <span className="flex items-center gap-1 text-[10.5px] font-semibold" style={{ color: BRAND.green }}>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: BRAND.green }} />
          LIVE
        </span>
      </div>

      <motion.div key={idea.title} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>
        <p className="mb-1 text-[17px] font-semibold leading-snug text-white">{idea.title}</p>
        <p className="mb-4 text-[13px] text-white/55">{idea.tagline}</p>
      </motion.div>

      <ScoreSnapshot demand={idea.demand} profit={idea.profit} feasibility={idea.feasibility} />

      <div className="mt-3 flex justify-center gap-1.5">
        {DEMO_IDEAS.map((d, idx) => (
          <span
            key={d.title}
            className="h-1 rounded-full transition-all duration-300"
            style={{ width: idx === i ? 18 : 6, background: idx === i ? BRAND.lavender : "rgba(255,255,255,0.18)" }}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Steps — a real ordered sequence (idea → validate → build), so a numbered,
// connected path encodes something true rather than decorating the section.
// The connecting line draws itself in as the section scrolls into view
// (GSAP ScrollTrigger, scrubbed to scroll position) instead of just
// appearing — the section's one "signature" motion moment.
// ---------------------------------------------------------------------------
const STEPS = [
  {
    icon: <Lightbulb size={16} />,
    title: "Describe the idea",
    body: "Tell Romiia the problem you've noticed and the edge you have on it. It generates one specific, buildable idea — not a list of generic filler.",
  },
  {
    icon: <ShieldCheck size={16} />,
    title: "See if it holds up",
    body: "Get demand, profit and feasibility scores, then run a concrete reality check before you spend a weekend building the wrong thing.",
  },
  {
    icon: <Hammer size={16} />,
    title: "Build with proof",
    body: "Work through a milestone ladder that only checks off with real proof — a live landing page, a real signup, a real conversation — not a checkbox you ticked yourself.",
  },
];

const FEATURES = [
  {
    icon: <ShieldCheck size={17} />,
    title: "End-to-end encrypted",
    body: "Every idea is encrypted with a key only your account holds. Romiia's own servers can't read them.",
    accent: BRAND.green,
  },
  {
    icon: <Globe2 size={17} />,
    title: "Same account, any device",
    body: "Sign in with the account you use on iOS. Ideas, scores and build progress sync everywhere instantly.",
    accent: BRAND.cyan,
  },
  {
    icon: <MessageCircle size={17} />,
    title: "An AI cofounder, not a form",
    body: "Chat with your idea directly — ask it to pressure-test the pitch, sharpen the monetization, or plan your next move.",
    accent: BRAND.lavender,
  },
  {
    icon: <Sparkles size={17} />,
    title: "A landing page in minutes",
    body: "Generate a real, one-of-a-kind landing page for your idea and publish it the same day you validate it.",
    accent: BRAND.mauve,
  },
];

function StepPath() {
  const containerRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const line = lineRef.current;
    if (!container || !line) return;
    const rows = container.querySelectorAll<HTMLElement>(".step-row");

    if (prefersReducedMotion()) {
      gsap.set(rows, { opacity: 1, y: 0 });
      gsap.set(line, { scaleY: 1 });
      return;
    }

    gsap.set(rows, { opacity: 0, y: 24 });
    gsap.set(line, { scaleY: 0, transformOrigin: "top" });

    const reveal = gsap.to(rows, {
      opacity: 1,
      y: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: 0.2,
      scrollTrigger: { trigger: container, start: "top 80%", once: true },
    });
    const draw = gsap.to(line, {
      scaleY: 1,
      ease: "none",
      scrollTrigger: { trigger: container, start: "top 78%", end: "bottom 60%", scrub: 0.6 },
    });

    return () => {
      reveal.scrollTrigger?.kill();
      reveal.kill();
      draw.scrollTrigger?.kill();
      draw.kill();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative mx-auto flex max-w-xl flex-col gap-8 pl-9 sm:pl-10">
      <div
        ref={lineRef}
        className="absolute bottom-3 left-[13px] top-3 w-px sm:left-[15px]"
        style={{ background: `linear-gradient(180deg, ${BRAND.lavender}, ${BRAND.mauve}55)` }}
      />
      {STEPS.map((step, idx) => (
        <div key={step.title} className="step-row relative">
          <span
            className="absolute -left-9 top-1 flex h-7 w-7 items-center justify-center rounded-full sm:-left-10"
            style={{ background: BRAND.surface, border: `1.5px solid ${BRAND.lavender}88`, color: BRAND.lavender }}
          >
            {step.icon}
          </span>
          <span
            className="mb-1 block text-[10.5px] font-semibold tracking-[0.16em] text-white/35"
            style={{ fontFamily: STUDIO.fontMono }}
          >
            STEP 0{idx + 1}
          </span>
          <h3 className="mb-1.5 text-[19px] font-semibold text-white">{step.title}</h3>
          <p className="max-w-md text-[14px] leading-relaxed text-white/55">{step.body}</p>
        </div>
      ))}
    </div>
  );
}

function FeatureGrid() {
  const ref = useScrollReveal<HTMLDivElement>(".feature-card");
  return (
    <div ref={ref} className="grid gap-4 sm:grid-cols-2">
      {FEATURES.map((f) => (
        <div
          key={f.title}
          className="feature-card flex h-full flex-col gap-3 rounded-[22px] p-6"
          style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}`, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 10px 24px rgba(0,0,0,0.16)" }}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ background: `${f.accent}22`, color: f.accent }}>
            {f.icon}
          </div>
          <h3 className="text-[16px] font-semibold text-white">{f.title}</h3>
          <p className="text-[13.5px] leading-relaxed text-white/55">{f.body}</p>
        </div>
      ))}
    </div>
  );
}

function CtaPanel() {
  const ref = useScrollReveal<HTMLDivElement>(".cta-panel");
  return (
    <div ref={ref}>
      <div
        className="cta-panel relative mx-auto flex max-w-2xl flex-col items-center gap-5 overflow-hidden rounded-[32px] px-8 py-14 text-center"
        style={{ background: "rgba(255,255,255,0.05)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.12)", boxShadow: "0 30px 70px rgba(0,0,0,0.4)" }}
      >
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-64 w-64 -translate-x-1/2 rounded-full opacity-30"
          style={{ background: BRAND.violet, filter: "blur(90px)" }}
        />
        <h2 className="relative text-[26px] font-semibold text-white sm:text-[30px]" style={{ fontFamily: STUDIO.fontDisplay }}>
          Same account, same ideas, any device
        </h2>
        <p className="relative max-w-md text-[14.5px] text-white/60">
          Sign in with the same account you use on the Romiia iOS app — your ideas are end-to-end
          encrypted and stay in sync everywhere you work.
        </p>
        <Link to="/signup" className="relative w-full sm:w-auto">
          <PrimaryButton className="!w-auto gap-2 px-8">
            <span className="flex items-center gap-2">
              Create your account
              <ArrowRight size={16} />
            </span>
          </PrimaryButton>
        </Link>
      </div>
    </div>
  );
}

export default function Landing() {
  const heroLineRef = useRef<HTMLSpanElement>(null);
  const heroGradientRef = useRef<HTMLSpanElement>(null);

  // Signature hero moment: the headline's first line splits into words and
  // rises into place (GSAP SplitText) instead of just being visible on
  // load — the gradient second line is deliberately NOT split, since
  // background-clip:text gradients don't survive being re-wrapped into
  // per-word spans; it gets a simple fade+rise immediately after instead.
  useEffect(() => {
    if (!heroLineRef.current || prefersReducedMotion()) return;
    const split = SplitText.create(heroLineRef.current, { type: "words" });
    gsap.set(split.words, { yPercent: 130, opacity: 0 });
    const tl = gsap.timeline({ delay: 0.1 });
    tl.to(split.words, { yPercent: 0, opacity: 1, duration: 0.85, ease: "power4.out", stagger: 0.06 });
    if (heroGradientRef.current) {
      tl.fromTo(heroGradientRef.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, "-=0.4");
    }
    return () => {
      tl.kill();
      split.revert();
    };
  }, []);

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <LiveBackground />

      <header className="sticky top-0 z-20 border-b border-white/[0.06]" style={{ background: "rgba(6,1,13,0.55)", backdropFilter: "blur(16px)" }}>
        <div className="container flex items-center justify-between py-4">
          <span className="text-xl font-semibold tracking-tight text-white" style={{ fontFamily: STUDIO.fontDisplay }}>
            Romiia
          </span>
          <nav className="flex items-center gap-2">
            <Link to="/signin" className="rounded-full px-4 py-2 text-[14px] font-medium text-white/70 transition-colors hover:text-white">
              Log in
            </Link>
            <Link to="/signup" className="rounded-full px-4 py-2 text-[14px] font-semibold text-white" style={{ background: GRADIENTS.primaryButton }}>
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero — sized to the viewport below the sticky header so the CTA
            is always visible on load, no scroll required to find it. */}
        <section className="container flex min-h-[calc(100svh-65px)] flex-col justify-center gap-8 py-8 lg:grid lg:grid-cols-[1.1fr_1fr] lg:items-center lg:gap-10">
          <div className="flex flex-col items-center gap-4 text-center sm:gap-5 lg:items-start lg:text-left">
            <span
              className="rounded-full px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.14em] text-white/60"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", fontFamily: STUDIO.fontMono }}
            >
              AI COFOUNDER · IDEA TO PROOF
            </span>
            <h1
              className="max-w-xl text-[32px] font-semibold leading-[1.1] tracking-tight text-white sm:text-[44px] lg:text-[54px]"
              style={{ fontFamily: STUDIO.fontDisplay }}
            >
              <span ref={heroLineRef} className="inline-block">Most ideas die from guessing.</span>
              <br />
              <span ref={heroGradientRef} className="inline-block">
                <GradientText>Prove yours first.</GradientText>
              </span>
            </h1>
            <p className="max-w-md text-[14.5px] leading-relaxed text-white/60 sm:text-[16px]">
              Romiia scores your idea on demand, profit and feasibility, helps you validate it with real
              people, and walks you through building it — with proof at every step, not checkboxes.
            </p>
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-3 lg:justify-start">
              <Link to="/signup" className="w-full sm:w-auto">
                <PrimaryButton className="!h-12 !w-auto px-8">
                  Start building — it's free
                </PrimaryButton>
              </Link>
              <Link to="/signin" className="w-full sm:w-auto">
                <SecondaryButton className="!h-12 !w-auto px-8">
                  I already have an account
                </SecondaryButton>
              </Link>
            </div>
          </div>

          <div className="hidden justify-center lg:flex lg:justify-end">
            <HeroScoreDemo />
          </div>
        </section>

        {/* Steps */}
        <section className="container py-16 sm:py-24">
          <div className="mb-14 text-center">
            <span className="text-[11px] font-semibold tracking-[0.16em] text-white/35" style={{ fontFamily: STUDIO.fontMono }}>
              HOW IT WORKS
            </span>
            <h2 className="mt-2 text-[28px] font-semibold text-white sm:text-[34px]" style={{ fontFamily: STUDIO.fontDisplay }}>
              From a hunch to something real
            </h2>
          </div>
          <StepPath />
        </section>

        {/* Features */}
        <section className="container py-16 sm:py-24">
          <div className="mb-12 text-center">
            <h2 className="text-[28px] font-semibold text-white sm:text-[34px]" style={{ fontFamily: STUDIO.fontDisplay }}>
              Built to be trusted with your idea
            </h2>
          </div>
          <FeatureGrid />
        </section>

        {/* Cross-device CTA */}
        <section className="container py-16 sm:py-24">
          <CtaPanel />
        </section>
      </main>

      <footer className="container flex flex-col items-center gap-3 border-t border-white/[0.06] py-10 text-center sm:flex-row sm:justify-between sm:text-left">
        <span className="text-[13px] text-white/40">© {new Date().getFullYear()} Romiia</span>
        <span className="text-[13px] text-white/40">Also on iOS</span>
      </footer>
    </div>
  );
}
