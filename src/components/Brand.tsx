import { type ReactNode, useId, useEffect, useRef, useState } from "react";
import { X, Sparkles } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform, type Variants } from "framer-motion";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { BRAND, GRADIENTS } from "@/lib/theme";
import { cn } from "@/lib/utils";

gsap.registerPlugin(SplitText);
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// ---------------------------------------------------------------------------
// Shared motion building blocks (motion-primitives.com patterns, implemented
// directly against this project's existing framer-motion dependency).
// ---------------------------------------------------------------------------

/** App-wide GSAP entrance: fades + rises every element matching `selector`
 *  inside `containerRef` on mount, staggered — the same "cascade in" moment
 *  used by IdeaDetail's bento grid, reused here so every other screen (auth
 *  forms, Dashboard rows, History cards, settings lists) gets the same
 *  premium feel instead of a flat instant render. Call once per page; pass
 *  a dependency array (e.g. `[loading]`) to re-run once data finishes
 *  loading instead of animating empty placeholders. */
export function useEntranceStagger(
  containerRef: React.RefObject<HTMLElement>,
  selector: string,
  deps: React.DependencyList = [],
  opts: { stagger?: number; y?: number; duration?: number; delay?: number } = {},
) {
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const items = root.querySelectorAll<HTMLElement>(selector);
    if (!items.length) return;
    if (prefersReducedMotion()) {
      gsap.set(items, { opacity: 1, y: 0 });
      return;
    }
    gsap.set(items, { opacity: 0, y: opts.y ?? 22 });
    const tween = gsap.to(items, {
      opacity: 1,
      y: 0,
      duration: opts.duration ?? 0.6,
      ease: "power3.out",
      stagger: opts.stagger ?? 0.07,
      delay: opts.delay ?? 0,
    });
    return () => { tween.kill(); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** GSAP word-reveal for a page's headline — same SplitText rise-in used on
 *  Landing.tsx's hero and IdeaDetail's title, factored out so any screen
 *  with a real headline (auth, settings, static content pages) can use it
 *  without re-registering SplitText or duplicating the timeline. */
export function useHeadlineReveal(ref: React.RefObject<HTMLElement>, deps: React.DependencyList = []) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion()) {
      gsap.set(el, { opacity: 1 });
      return;
    }
    let split: SplitText | null = null;
    try {
      split = SplitText.create(el, { type: "words" });
      gsap.set(split.words, { yPercent: 120, opacity: 0 });
      gsap.to(split.words, { yPercent: 0, opacity: 1, duration: 0.65, ease: "power4.out", stagger: 0.045 });
    } catch {
      gsap.set(el, { opacity: 0 });
      gsap.to(el, { opacity: 1, duration: 0.4 });
    }
    return () => { split?.revert(); };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Quick elastic tap-bounce for a button ref — the same tactile feedback
 *  used on the Build It sheet's dropdowns, generalized for any button. */
export function usePressBounce<T extends HTMLElement = HTMLButtonElement>() {
  const ref = useRef<T>(null);
  const onTap = () => {
    if (!ref.current || prefersReducedMotion()) return;
    gsap.fromTo(ref.current, { scale: 0.97 }, { scale: 1, duration: 0.34, ease: "elastic.out(1, 0.5)" });
  };
  return { ref, onTap };
}

/** Counts smoothly to `value` on mount/change via a spring, instead of just
 *  printing the number — the "AnimatedNumber" pattern. Renders a MotionValue
 *  as text directly (framer-motion updates the DOM node itself), so this
 *  never causes a React re-render on every tick. */
export function AnimatedNumber({ value, className, style }: { value: number; className?: string; style?: React.CSSProperties }) {
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 130, damping: 22, mass: 0.6 });
  const rounded = useTransform(spring, (v) => Math.round(v).toLocaleString());
  useEffect(() => { mv.set(value); }, [value, mv]);
  return <motion.span className={className} style={style}>{rounded}</motion.span>;
}

const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.03 } },
};
const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] } },
};

/** Wrap a list/section in this, wrap each child in <FadeInItem>, and the
 *  children animate in one after another on mount instead of popping in all
 *  at once — the "AnimatedGroup" entrance pattern. */
export function FadeInStagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={staggerContainer} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}
export function FadeInItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div className={className} variants={staggerItem}>
      {children}
    </motion.div>
  );
}

/** Rounded, bordered "brandSurface" panel — the app's default card look.
 *  Every card in the app renders through this one component, so a subtle
 *  glass bevel (an inset top-edge light catch — the same cue "Liquid Glass"
 *  premium-SaaS surfaces use) reaches every screen at once, as a box-shadow
 *  layer rather than an extra DOM node so existing layouts (grids, flex
 *  rows expecting Surface as the direct sized child) don't shift. `glow`
 *  wraps in one extra element ONLY when passed — an ambient tinted halo for
 *  the handful of places that deserve extra emphasis (e.g. a featured
 *  card), opt-in per the "spend your boldness in one place" rule. */
export function Surface({
  children,
  className,
  radius = 22,
  onClick,
  glow,
}: {
  children: ReactNode;
  className?: string;
  radius?: number;
  onClick?: () => void;
  glow?: string;
}) {
  const Comp = onClick ? "button" : "div";
  const card = (
    <Comp
      onClick={onClick}
      className={cn("relative text-left w-full", onClick && "transition-transform active:scale-[0.99]", className)}
      style={{
        background: BRAND.surface,
        border: `1px solid ${BRAND.stroke}`,
        borderRadius: radius,
        boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.06), 0 14px 30px rgba(0,0,0,0.18)",
      }}
    >
      {children}
    </Comp>
  );
  if (!glow) return card;
  return (
    <div className="relative w-full">
      <div
        className="pointer-events-none absolute -inset-2 -z-10 opacity-30"
        style={{ background: glow, filter: "blur(28px)", borderRadius: radius }}
      />
      {card}
    </div>
  );
}

/** sexyPrimaryButton port — 54px gradient pill. */
export function PrimaryButton({
  children,
  onClick,
  type = "button",
  disabled,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.015, boxShadow: `0 12px 30px ${BRAND.violet}59, 0 4px 10px rgba(0,0,0,0.3)` }}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={cn(
        "flex h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-[17px] font-semibold text-white shadow-lg disabled:opacity-50",
        className,
      )}
      style={{ background: GRADIENTS.primaryButton, boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.16), 0 6px 18px rgba(0,0,0,0.28)" }}
    >
      {children}
    </motion.button>
  );
}

/** sexySecondaryButton port — brandSurface pill with a subtle stroke. */
export function SecondaryButton({
  children,
  onClick,
  disabled,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.012, background: "rgba(255,255,255,0.06)" }}
      whileTap={disabled ? undefined : { scale: 0.975 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={cn(
        "flex h-[54px] w-full items-center justify-center rounded-2xl text-[16px] font-medium text-white/90 disabled:opacity-50",
        className,
      )}
      style={{ background: BRAND.surface, border: "1px solid rgba(255,255,255,0.12)" }}
    >
      {children}
    </motion.button>
  );
}

/** BigRowButton port — icon bubble + title/subtitle + chevron. */
export function BigRowButton({
  title,
  subtitle,
  icon,
  bubbleColor,
  iconColor,
  onClick,
  borderGradient,
}: {
  title: string;
  subtitle: string;
  icon: ReactNode;
  bubbleColor: string;
  iconColor: string;
  onClick: () => void;
  /** Optional 2-color gradient border (from premiumPalette(seed:)) — the poster
   *  card on iOS tints its stroke per-idea instead of using one fixed color. */
  borderGradient?: [string, string];
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.012, y: -1 }}
      whileTap={{ scale: 0.985 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className="flex w-full items-center gap-3 p-3.5 text-left"
      style={
        borderGradient
          ? {
              background: BRAND.surface,
              backgroundImage: `linear-gradient(${BRAND.surface}, ${BRAND.surface}), linear-gradient(135deg, ${borderGradient[0]}B3, ${borderGradient[1]}80)`,
              backgroundOrigin: "border-box",
              backgroundClip: "padding-box, border-box",
              border: "1.5px solid transparent",
              borderRadius: 18,
            }
          : { background: BRAND.surface, border: `1px solid ${BRAND.stroke}`, borderRadius: 18 }
      }
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
        style={{ background: bubbleColor }}
      >
        <span style={{ color: iconColor }}>{icon}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-white">{title}</p>
        <p className="truncate text-[12px] font-medium text-white/55">{subtitle}</p>
      </div>
      <span className="text-white/30">›</span>
    </motion.button>
  );
}

/** homeStat port — icon + big number + label, used in the stats row. Counts
 *  up when the value is numeric instead of just printing it. */
export function HomeStat({ value, label, icon, accent }: { value: string | number; label: string; icon: ReactNode; accent: string }) {
  return (
    <Surface radius={16} className="flex flex-col items-center gap-1 py-3">
      <span style={{ color: accent }}>{icon}</span>
      {typeof value === "number" ? (
        <AnimatedNumber value={value} className="text-lg font-semibold text-white" />
      ) : (
        <span className="text-lg font-semibold text-white">{value}</span>
      )}
      <span className="text-[11px] font-medium text-white/55">{label}</span>
    </Surface>
  );
}

/** subScore port — a labeled score row with a tinted icon circle. */
export function ScoreRow({ label, value, icon, accent }: { label: string; value: number; icon: ReactNode; accent: string }) {
  return (
    <div className="flex w-full items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2.5">
      <div className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full" style={{ background: `${accent}29` }}>
        <span style={{ color: accent }}>{icon}</span>
      </div>
      <span className="flex-1 text-[13.5px] font-semibold text-white/85">{label}</span>
      <AnimatedNumber value={value} className="text-[15px] font-semibold text-white" />
    </div>
  );
}

/** Circular score ring — signature element for the Home "you're building"
 *  card: a glance at the ring communicates the score before the eye even
 *  reaches the title. Sweeps in with a spring (matching ScoreSnapshot's
 *  gauge ring — same technique, same easing token, reused rather than a
 *  second one-off animation) instead of snapping to its final state, with a
 *  soft ambient glow behind it so the ring reads as the room's light
 *  source, not a flat icon. */
export function ScoreRing({
  value, size = 92, thickness = 9, holeColor = BRAND.surface,
}: { value: number; size?: number; thickness?: number; holeColor?: string }) {
  const uid = useId();
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * (pct / 100);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="pointer-events-none absolute -inset-3 -z-10 rounded-full opacity-40"
        style={{ background: BRAND.lavender, filter: "blur(20px)" }}
      />
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth={thickness} />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#scoreRingGrad-${uid})`} strokeWidth={thickness} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - dash }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        />
        <defs>
          <linearGradient id={`scoreRingGrad-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={BRAND.mauve} />
            <stop offset="100%" stopColor={BRAND.lavender} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute rounded-full" style={{ inset: thickness, background: holeColor }} />
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber value={pct} className="text-[24px] font-semibold leading-none text-white" />
        <span className="text-[9px] font-medium text-white/40">/100</span>
      </div>
    </div>
  );
}

/** Gradient-text title helper (Romiia wordmark / section headers). */
export function GradientText({ children, gradient = GRADIENTS.title, className }: { children: ReactNode; gradient?: string; className?: string }) {
  return (
    <span
      className={className}
      style={{
        background: gradient,
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
      }}
    >
      {children}
    </span>
  );
}

/** IdeaSnapshotCard port — a score ring (overall) beside 3 labeled gauge bars
 *  (Demand/Profit/Feasibility), plus a "Why these scores?" row. */
export function ScoreSnapshot({
  demand,
  profit,
  feasibility,
  onExplain,
}: {
  demand: number;
  profit: number;
  feasibility: number;
  onExplain?: () => void;
}) {
  const overall = Math.round((demand + profit + feasibility) / 3);
  const r = 33;
  const c = 2 * Math.PI * r;
  const dash = c * (overall / 100);
  return (
    <div
      className="flex w-full flex-col gap-3 p-3.5"
      style={{
        background: "rgba(0,0,0,0.22)",
        borderRadius: 22,
        border: "1px solid rgba(255,255,255,0.10)",
      }}
    >
      <div className="flex items-center gap-4">
        <div className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center">
          <svg width="74" height="74" viewBox="0 0 74 74" className="-rotate-90">
            <circle cx="37" cy="37" r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="8" />
            <motion.circle
              cx="37" cy="37" r={r} fill="none" stroke="url(#ringGrad)" strokeWidth="8" strokeLinecap="round"
              strokeDasharray={`${c} ${c}`}
              initial={{ strokeDashoffset: c }}
              animate={{ strokeDashoffset: c - dash }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
            <defs>
              <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={BRAND.mauve} />
                <stop offset="100%" stopColor={BRAND.lavender} />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute flex flex-col items-center">
            <AnimatedNumber value={overall} className="text-[22px] font-semibold text-white" />
            <span className="text-[8.5px] font-semibold tracking-wider text-white/55">SCORE</span>
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-2.5">
          <Gauge label="Demand" value={demand} colors={[BRAND.lavender, BRAND.mauve]} />
          <Gauge label="Profit" value={profit} colors={[BRAND.cyan, BRAND.violet]} />
          <Gauge label="Feasibility" value={feasibility} colors={[BRAND.green, BRAND.teal]} />
        </div>
      </div>
      {onExplain && (
        <button
          onClick={onExplain}
          className="flex min-h-[36px] items-center justify-center gap-1.5 pt-0.5 text-[12px] font-semibold"
          style={{ color: `${BRAND.lavender}EB` }}
        >
          <Sparkles size={12} />
          <span>Why these scores?</span>
          <span>›</span>
        </button>
      )}
    </div>
  );
}

function Gauge({ label, value, colors }: { label: string; value: number; colors: [string, string] }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[11.5px] font-semibold text-white/70">{label}</span>
        <AnimatedNumber value={value} className="text-[11.5px] font-semibold text-white/90" />
      </div>
      <div className="h-[7px] w-full overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${colors[0]}, ${colors[1]})` }}
          initial={{ width: 0 }}
          animate={{ width: `${value}%` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
    </div>
  );
}

/** Pill tab bar — used by Strategy (Pitch/Moat/Next Move), Breakdown
 *  (Idea/Monetize) and Validate (Reality/Demand/Cost). */
// The active pill's background is a single shared-layout element (framer-
// motion's layoutId) rather than a background swapped per-button — so
// switching tabs SLIDES the highlight from its old position to its new one
// instead of just cutting between two static states. Same technique as
// motion-primitives' AnimatedBackground component (motion-primitives.com/
// docs/animated-background), reimplemented directly against the
// framer-motion already in this project rather than pulling in the library.
// useId() namespaces the layoutId per instance so multiple PillTabBars on
// the same screen (Validate/Strategy/Breakdown all use this) never animate
// into each other.
export function PillTabBar<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string; icon?: ReactNode }[];
  value: T;
  onChange: (t: T) => void;
}) {
  const uid = useId();
  return (
    <div className="flex gap-1.5 rounded-full bg-black/30 p-1" style={{ border: "1px solid rgba(255,255,255,0.10)" }}>
      {tabs.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className="relative flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-[12.5px] font-semibold"
            style={{ color: on ? "white" : "rgba(255,255,255,0.6)" }}
          >
            {on && (
              <motion.span
                layoutId={`pill-bg-${uid}`}
                className="absolute inset-0 rounded-full"
                style={{ background: GRADIENTS.titleAlt, boxShadow: `0 4px 14px ${BRAND.mauve}66` }}
                transition={{ type: "spring", stiffness: 500, damping: 34 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {t.icon}
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Sheet port — the app's bottom/modal sheet presentation. Glass panel (blur,
 *  soft glow, gradient close pill) with a GSAP entrance AND exit — the old
 *  version just cut to `null` the instant `open` went false, so closing a
 *  sheet was a hard pop instead of a dismissal. Now the panel scales/rises
 *  in on open and eases back out on close, staying mounted just long enough
 *  to finish that exit tween. Backdrop click and the X both simply call the
 *  real `onClose` (flip `open` false) — a single effect watching `open`
 *  handles the exit animation regardless of what triggered it. */
export function Sheet({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const [mounted, setMounted] = useState(open);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!mounted || !backdrop || !panel) return;
    if (prefersReducedMotion()) {
      setMounted(false);
      return;
    }
    gsap.to(panel, { opacity: 0, y: 32, scale: 0.96, duration: 0.26, ease: "power2.in" });
    gsap.to(backdrop, { opacity: 0, duration: 0.26, ease: "power2.in", onComplete: () => setMounted(false) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || !mounted) return;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!backdrop || !panel || prefersReducedMotion()) return;
    gsap.set(backdrop, { opacity: 0 });
    gsap.set(panel, { opacity: 0, y: 48, scale: 0.95 });
    gsap.to(backdrop, { opacity: 1, duration: 0.3, ease: "power2.out" });
    gsap.to(panel, { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "power4.out" });
  }, [open, mounted]);

  if (!mounted) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        ref={backdropRef}
        className="absolute inset-0"
        style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)" }}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={cn(
          "relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] sm:m-4",
          wide ? "sm:max-w-2xl" : "sm:max-w-md",
        )}
        style={{
          background: "rgba(255,255,255,0.06)",
          backdropFilter: "blur(24px)",
          border: "1px solid rgba(255,255,255,0.14)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.55)",
        }}
      >
        <div
          className="pointer-events-none absolute -top-24 left-1/2 h-44 w-80 -translate-x-1/2 rounded-full opacity-25"
          style={{ background: BRAND.violet, filter: "blur(70px)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-20 -right-16 h-36 w-56 rounded-full opacity-[0.12]"
          style={{ background: BRAND.mauve, filter: "blur(70px)" }}
        />
        <div className="relative flex justify-center pt-3 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-white/20" />
        </div>
        <div className="relative flex items-center justify-between px-5 pb-3 pt-4">
          <h2 className="text-[18px] font-semibold">
            <GradientText gradient={GRADIENTS.titleAlt}>{title}</GradientText>
          </h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-transform active:scale-90"
            style={{ background: GRADIENTS.primaryButton }}
          >
            <X size={16} />
          </button>
        </div>
        <div className="relative flex-1 overflow-y-auto px-5 pb-6">{children}</div>
      </div>
    </div>
  );
}
