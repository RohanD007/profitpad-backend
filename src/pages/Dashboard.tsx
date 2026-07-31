import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Flame, Heart, DollarSign, Hammer, ChevronRight, ArrowRight } from "lucide-react";
import gsap from "gsap";
import { useAuth } from "@/hooks/useAuth";
import { loadIdeas, type StoredIdea } from "@/lib/ideaContent";
import { getStreak } from "@/lib/streak";
import { fetchFounderProfile } from "@/lib/founderProfile";
import { completedCount, MILESTONES } from "@/lib/buildJourney";
import { getCommittedId } from "@/lib/commit";
import { AppShell } from "@/components/AppShell";
import { Surface, PrimaryButton, ScoreRow, ScoreRing, Sheet, useEntranceStagger, usePressBounce } from "@/components/Brand";
// FadeInStagger/FadeInItem (framer-motion) replaced by useEntranceStagger
// (GSAP) above, matching the rest of this revamp.
import { ActivityCalendarSheet } from "@/components/ActivityCalendarSheet";
import { BRAND, GRADIENTS } from "@/lib/theme";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

function greeting(name: string): string {
  const h = new Date().getHours();
  const part = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}` : part;
}

export default function Dashboard() {
  const { user, dek } = useAuth();
  const navigate = useNavigate();
  const [ideas, setIdeas] = useState<StoredIdea[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [showActivity, setShowActivity] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const streak = getStreak();

  const mainRef = useRef<HTMLElement>(null);
  const featuredCardRef = useRef<HTMLDivElement>(null);
  const streakBounce = usePressBounce<HTMLButtonElement>();
  const howItWorksBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".dash-reveal", [ideas]);

  // Subtle breathing glow on the "you're building" card — same technique as
  // IdeaDetail's ChatTile, so the one thing the user should act on today
  // feels quietly alive instead of static.
  useEffect(() => {
    const el = featuredCardRef.current;
    if (!el || prefersReducedMotion()) return;
    const tween = gsap.to(el, {
      boxShadow: `0 0 0 1px ${BRAND.lavender}55, 0 20px 50px ${BRAND.lavender}22`,
      duration: 1.8,
      repeat: -1,
      yoyo: true,
      ease: "sine.inOut",
    });
    return () => { tween.kill(); };
  }, [ideas]);

  useEffect(() => {
    if (!user || !dek) return;
    loadIdeas(user.id, dek)
      .then(setIdeas)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your ideas."));
    fetchFounderProfile(user.id).then((p) => setName(p?.name?.split(" ")[0] ?? ""));
  }, [user, dek]);

  // Ideas are fetched once on mount, not pushed live — so if Home was already
  // open before an idea was generated/edited elsewhere (another tab, the iOS
  // app), it would otherwise keep showing stale data indefinitely. Re-pull
  // whenever this tab regains focus or comes back from the background.
  useEffect(() => {
    if (!user || !dek) return;
    const reload = () => loadIdeas(user.id, dek).then(setIdeas).catch(() => {});
    const onFocus = () => reload();
    const onVisible = () => { if (document.visibilityState === "visible") reload(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [user, dek]);

  // Home shows the ACTUALLY committed idea ("Build this one" on the idea
  // page), matching LandingView.swift's ideaStore.committedIdea — not just
  // whichever idea happens to be first. If nothing's committed yet, Home
  // shows the "pick one to build" nudge instead, same as the app's empty state.
  const committedId = getCommittedId();
  const featured = ideas?.find((i) => i.id === committedId) ?? null;
  const rest = ideas ? ideas.filter((i) => i.id !== featured?.id) : [];
  const favCount = ideas?.filter((i) => i.isFavorite).length ?? 0;

  return (
    <AppShell activeTab="home">
      <main ref={mainRef} className="container relative z-10 flex max-w-xl flex-col gap-5 pb-40 pt-6">
        <div
          className="dash-reveal relative overflow-hidden rounded-[32px] p-6"
          style={{ background: "linear-gradient(135deg, rgba(167,155,208,0.12), rgba(165,133,160,0.05))", border: "1px solid rgba(255,255,255,0.10)" }}
        >
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full opacity-[0.20]" style={{ background: BRAND.lavender, filter: "blur(70px)" }} />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full opacity-[0.14]" style={{ background: BRAND.mauve, filter: "blur(60px)" }} />

          <div className="relative flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img src="/assets/romiia-logo.png" alt="" className="h-9 w-9 rounded-[11px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 6px 18px rgba(126,112,180,0.4)" }} />
              <span
                className="text-[24px] font-extrabold leading-none tracking-tight"
                style={{ backgroundImage: "linear-gradient(90deg, #A585A0, #A79BD0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
              >
                Romiia
              </span>
            </div>
            <button
              ref={streakBounce.ref}
              onClick={() => { streakBounce.onTap(); setShowActivity(true); }}
              className="flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2"
              style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)" }}
            >
              <span>🔥</span>
              <span className="text-[13px] font-semibold text-white/90">
                {streak.current > 0 ? streak.current : "—"}
              </span>
              <ChevronRight size={12} className="text-white/40" />
            </button>
          </div>

          <h1 className="relative mt-5 text-left text-[36px] font-semibold leading-[1.05] tracking-tight text-white">
            {greeting(name)}
          </h1>
          <p className="relative mt-1.5 text-left text-[14px] font-medium text-white/55">
            Your daily build command center.
          </p>
        </div>

        <div className="dash-reveal grid w-full grid-cols-2 gap-3">
          <div className="flex items-center gap-3 rounded-2xl px-4 py-4" style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}` }}>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] text-white" style={{ background: "linear-gradient(135deg, #A79BD0, #A585A0)" }}>
              <Flame size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[21px] font-semibold leading-none text-white">{ideas?.length ?? 0}</p>
              <p className="mt-1 text-[11.5px] font-medium text-white/55">Ideas</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl px-4 py-4" style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}` }}>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] text-white" style={{ background: "linear-gradient(135deg, #C6A6C6, #A585A0)" }}>
              <Heart size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[21px] font-semibold leading-none text-white">{favCount}</p>
              <p className="mt-1 text-[11.5px] font-medium text-white/55">Favorites</p>
            </div>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {!ideas && !error && <p className="pt-4 text-sm text-white/50">Loading your ideas…</p>}

        {(featured || rest.length > 0) && (
          <div className="flex w-full flex-col gap-2.5">
            {featured && (
              <div ref={featuredCardRef} className="dash-reveal relative overflow-hidden" style={{ borderRadius: 26 }}>
                <div
                  className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full opacity-[0.22]"
                  style={{ background: BRAND.lavender, filter: "blur(60px)" }}
                />
                <Link to={`/app/idea/${featured.id}`} className="relative block w-full text-left">
                  <Surface radius={26} className="flex flex-col gap-4 p-6">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex flex-col gap-2.5">
                        <div className="flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold tracking-wide" style={{ background: `${BRAND.lavender}22`, color: BRAND.lavender }}>
                          <Hammer size={11} />
                          <span>YOU'RE BUILDING</span>
                        </div>
                        <p className="text-left text-[25px] font-semibold leading-snug text-white">{featured.title}</p>
                      </div>
                      <ScoreRing value={(featured.score + featured.monetizationPotential + featured.potential) / 3} />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <ScoreRow label="Demand" value={featured.score} icon={<Flame size={11} />} accent={BRAND.lavender} />
                      <ScoreRow label="Profit" value={featured.monetizationPotential} icon={<DollarSign size={11} />} accent={BRAND.cyan} />
                      <ScoreRow label="Feasibility" value={featured.potential} icon={<Hammer size={11} />} accent={BRAND.green} />
                    </div>
                    <div className="flex flex-col gap-1.5 pt-1">
                      <div className="flex items-center justify-between text-[11.5px] font-semibold">
                        <span className="text-white/55">Build journey</span>
                        <span className="text-white/80">
                          {completedCount(featured.id)} of {MILESTONES.length} steps
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full"
                          style={{
                            background: GRADIENTS.success,
                            width: `${Math.max(4, (completedCount(featured.id) / MILESTONES.length) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1 pt-0.5 text-[13.5px] font-semibold" style={{ color: BRAND.pink }}>
                      <ArrowRight size={12} />
                      <span>Open your build</span>
                    </div>
                  </Surface>
                </Link>
              </div>
            )}

            {rest.map((idea) => (
              <div className="dash-reveal" key={idea.id}>
                <Link to={`/app/idea/${idea.id}`} className="w-full text-left">
                  <Surface radius={18} className="flex items-center gap-3 px-4 py-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] text-white" style={{ background: "linear-gradient(135deg, #7EE8FA, #7E70B4)" }}>
                      <Hammer size={15} />
                    </div>
                    <div className="min-w-0 flex-1 text-left">
                      <p className="truncate text-[14.5px] font-semibold text-white">{idea.title}</p>
                      <p className="truncate text-[12px] font-medium text-white/55">{idea.tagline}</p>
                    </div>
                    <ChevronRight size={14} className="shrink-0 text-white/35" />
                  </Surface>
                </Link>
              </div>
            ))}
          </div>
        )}

        {ideas && ideas.length === 0 && (
          <Surface radius={20} className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <p className="text-[15px] font-semibold text-white">Pick one to build</p>
            <p className="text-[12.5px] font-medium text-white/55">Generate your first idea and make it your daily focus.</p>
          </Surface>
        )}

        {ideas && ideas.length > 0 && !featured && (
          <Surface radius={18} className="flex items-center gap-2.5 px-4 py-3.5 text-left">
            <Hammer size={15} style={{ color: BRAND.mauve }} />
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-semibold text-white">Pick one to build</p>
              <p className="text-[12px] font-medium text-white/55">Open an idea below and tap "Build this one" to make it your daily focus.</p>
            </div>
          </Surface>
        )}

        <div className="w-full pt-2">
          <PrimaryButton onClick={() => navigate("/app/new")}>
            {featured ? "Generate new idea" : "Create your first idea"}
          </PrimaryButton>
        </div>
        <button
          ref={howItWorksBounce.ref}
          onClick={() => { howItWorksBounce.onTap(); setShowHowItWorks(true); }}
          className="self-center text-[14px] font-medium text-white/55"
        >
          How it works
        </button>
      </main>

      <ActivityCalendarSheet open={showActivity} onClose={() => setShowActivity(false)} ideas={ideas ?? []} streak={streak} />

      <Sheet open={showHowItWorks} onClose={() => setShowHowItWorks(false)} title="How Romiia works">
        <div className="flex flex-col gap-4 text-[14px] leading-relaxed text-white/80">
          <p><strong className="text-white">1. Generate.</strong> Describe a problem you've noticed and your personal edge — Romiia invents one specific, buildable idea and scores it on demand, profit and feasibility.</p>
          <p><strong className="text-white">2. Validate & build.</strong> Run a reality check, chat with the idea's cofounder, and generate a real landing page you can publish today.</p>
          <p><strong className="text-white">3. Prove your journey.</strong> Work through the build ladder with real proof at each step — Romiia Agent checks in, verifies what it actually can, and plans your next move.</p>
        </div>
      </Sheet>
    </AppShell>
  );
}
