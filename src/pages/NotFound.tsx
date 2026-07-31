import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Compass } from "lucide-react";
import gsap from "gsap";
import { LiveBackground } from "@/components/LiveBackground";
import { GradientText } from "@/components/Brand";
import { GRADIENTS } from "@/lib/theme";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// This was still the default Lovable/Vite scaffold page (gray-100 background,
// plain black text) — never touched, didn't match the app's dark glass
// design language at all. Rebuilt to match every other public page's look
// (LiveBackground + glass card) with a real GSAP entrance instead of an
// instant, unstyled render.
const NotFound = () => {
  const location = useLocation();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      gsap.set(el, { opacity: 1, y: 0, scale: 1 });
      return;
    }
    gsap.fromTo(
      el,
      { opacity: 0, y: 28, scale: 0.96 },
      { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "power4.out" },
    );
  }, []);

  return (
    <div className="relative min-h-screen">
      <LiveBackground />
      <div className="relative z-10 flex min-h-screen items-center justify-center px-6">
        <div
          ref={cardRef}
          className="flex w-full max-w-sm flex-col items-center gap-4 rounded-[30px] p-9 text-center"
          style={{ background: "rgba(255,255,255,0.06)", backdropFilter: "blur(20px)", border: "1px solid rgba(255,255,255,0.14)", boxShadow: "0 24px 48px rgba(0,0,0,0.35)" }}
        >
          <Compass size={30} style={{ color: "#A79BD0" }} />
          <h1 className="text-[64px] font-semibold leading-none">
            <GradientText gradient="linear-gradient(90deg, #A79BD0, #A585A0)">404</GradientText>
          </h1>
          <p className="text-[15px] font-medium text-white/70">
            This page doesn't exist — the link may be broken or the page may have moved.
          </p>
          <a
            href="/"
            className="mt-2 flex h-[50px] w-full items-center justify-center rounded-full text-[15px] font-semibold text-white transition-transform active:scale-[0.97]"
            style={{ background: GRADIENTS.primaryButton }}
          >
            Return to Romiia
          </a>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
