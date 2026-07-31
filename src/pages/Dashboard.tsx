import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Flame, Heart, DollarSign, Hammer, ChevronRight, ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { loadIdeas, type StoredIdea } from "@/lib/ideaContent";
import { getStreak } from "@/lib/streak";
import { fetchFounderProfile } from "@/lib/founderProfile";
import { completedCount, MILESTONES } from "@/lib/buildJourney";
import { getCommittedId } from "@/lib/commit";
import { AppShell } from "@/components/AppShell";
import { Surface, PrimaryButton, HomeStat, GradientText, ScoreRow, Sheet, FadeInStagger, FadeInItem } from "@/components/Brand";
import { ActivityCalendarSheet } from "@/components/ActivityCalendarSheet";
import { BRAND, GRADIENTS } from "@/lib/theme";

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

  useEffect(() => {
    if (!user || !dek) return;
    loadIdeas(user.id, dek)
      .then(setIdeas)
      .catch((err) => setError(err instanceof Error ? err.message : "Couldn't load your ideas."));
    fetchFounderProfile(user.id).then((p) => setName(p?.name?.split(" ")[0] ?? ""));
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
      <main className="container relative z-10 flex max-w-xl flex-col items-center gap-4 pb-40 pt-6 text-center">
        <div className="flex flex-col items-center gap-1.5 pt-2">
          <h1 className="text-[34px] font-semibold tracking-wide">
            <GradientText>Romiia</GradientText>
          </h1>
          <p className="text-[15px] font-medium text-white/60">{greeting(name)}</p>
        </div>

        <button
          onClick={() => setShowActivity(true)}
          className="flex items-center gap-2 rounded-full px-4 py-2"
          style={{ background: BRAND.surface, border: `1px solid ${BRAND.stroke}` }}
        >
          <span>🔥</span>
          <span className="text-[13px] font-semibold text-white/90">
            {streak.current > 0 ? `${streak.current} day streak` : "View activity"}
          </span>
          {streak.current > 0 && streak.best > streak.current && (
            <span className="text-[12px] font-semibold text-white/55">· best {streak.best}</span>
          )}
          <ChevronRight size={13} className="text-white/50" />
        </button>

        <FadeInStagger className="grid w-full grid-cols-2 gap-2.5">
          <FadeInItem>
            <HomeStat value={ideas?.length ?? 0} label="Ideas" icon={<Flame size={14} />} accent={BRAND.lavender} />
          </FadeInItem>
          <FadeInItem>
            <HomeStat value={favCount} label="Favorites" icon={<Heart size={14} />} accent={BRAND.mauve} />
          </FadeInItem>
        </FadeInStagger>

        {error && <p className="text-sm text-destructive">{error}</p>}
        {!ideas && !error && <p className="pt-4 text-sm text-white/50">Loading your ideas…</p>}

        {(featured || rest.length > 0) && (
          <FadeInStagger className="flex w-full flex-col gap-2.5">
            {featured && (
              <FadeInItem>
                <Link to={`/app/idea/${featured.id}`} className="w-full text-left">
                  <Surface radius={22} className="flex flex-col gap-3 p-[18px]">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-bold tracking-wide" style={{ color: BRAND.lavender }}>
                      <Hammer size={11} />
                      <span>YOU'RE BUILDING</span>
                    </div>
                    <p className="text-left text-[22px] font-semibold text-white">{featured.title}</p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[40px] font-semibold text-white">
                        {Math.round((featured.score + featured.monetizationPotential + featured.potential) / 3)}
                      </span>
                      <span className="text-[14px] font-medium text-white/40">/ 100</span>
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
                    <div className="flex items-center gap-1 pt-0.5 text-[13px] font-semibold" style={{ color: BRAND.pink }}>
                      <ArrowRight size={12} />
                      <span>Open your build</span>
                    </div>
                  </Surface>
                </Link>
              </FadeInItem>
            )}

            {rest.map((idea) => (
              <FadeInItem key={idea.id}>
                <Link to={`/app/idea/${idea.id}`} className="w-full text-left">
                  <Surface radius={16} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0 text-left">
                      <p className="truncate text-[14.5px] font-semibold text-white">{idea.title}</p>
                      <p className="truncate text-[12px] font-medium text-white/55">{idea.tagline}</p>
                    </div>
                    <ChevronRight size={14} className="shrink-0 text-white/35" />
                  </Surface>
                </Link>
              </FadeInItem>
            ))}
          </FadeInStagger>
        )}

        {ideas && ideas.length === 0 && (
          <Surface radius={16} className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <p className="text-[14.5px] font-semibold text-white">Pick one to build</p>
            <p className="text-[12px] font-medium text-white/55">Generate your first idea and make it your daily focus.</p>
          </Surface>
        )}

        {ideas && ideas.length > 0 && !featured && (
          <Surface radius={16} className="flex items-center gap-2.5 px-4 py-3.5 text-left">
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
        <button onClick={() => setShowHowItWorks(true)} className="text-[14px] font-medium text-white/55">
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
