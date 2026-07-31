import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles, ChevronRight, ChevronLeft, Layers, FileText, Zap, ShieldCheck,
  MessageCircle, Copy, Flag, Target, MessageSquare, Globe, Hammer,
  Megaphone, Users, DollarSign, Repeat2, Check, Circle, MapPin, ArrowUpRight,
  Bookmark, Sparkle,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getIdea, updateIdea, type IdeaContent, type StoredIdea } from "@/lib/ideaContent";
import { validateIdea, type ValidationResult } from "@/lib/validate";
import { landingPageHTML, publishLandingPage } from "@/lib/landingPage";
import { loadBuildKit, type BuildKit } from "@/lib/buildKit";
import { chatWithIdea, type ChatMessage } from "@/lib/chat";
import { MILESTONES, PHASES, loadProofs, setProof, isValidProof, verifyLink, type Proof, type Milestone } from "@/lib/buildJourney";
import { loadDeepDive, type DeepDive } from "@/lib/deepDive";
import { loadMove, completeMoveAndPlanNext, getMomentum, type CoPilotMove } from "@/lib/copilot";
import { recordActivity } from "@/lib/streak";
import { runAgent, loadAgentRuns, type AgentRun } from "@/lib/agent";
import { isCommitted, commitToBuild, clearCommitment } from "@/lib/commit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { LiveBackground } from "@/components/LiveBackground";
import { AppShell } from "@/components/AppShell";
import { PillTabBar, Sheet, Surface } from "@/components/Brand";
import { BRAND, GRADIENTS, STUDIO } from "@/lib/theme";
import { cn } from "@/lib/utils";

type SheetId = "build" | "journey" | "strategy" | "breakdown" | "agent" | "chat" | null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const MILESTONE_ICONS: Record<string, any> = {
  scope: Target,
  "message-circle": MessageSquare,
  globe: Globe,
  hammer: Hammer,
  megaphone: Megaphone,
  users: Users,
  "dollar-sign": DollarSign,
  repeat: Repeat2,
};

/** Web port of HistoryResultScreen (GenerateView.swift's ResultScreen shares the
 *  same building blocks). Order matches the real screen exactly: header with a
 *  back button, "Build this one" commit row, landing-page tap card, score
 *  snapshot (ring + gauges), the Build Journey row, the Romiia Agent button, an
 *  INLINE expandable Validate card, Strategy button, Breakdown button, then the
 *  full-width Chat button. No bottom Share/New-idea row — that only exists on
 *  the fresh-generation screen, not here. */
export default function IdeaDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, dek } = useAuth();
  const navigate = useNavigate();

  const [idea, setIdea] = useState<StoredIdea | null>(null);
  const [loading, setLoading] = useState(true);
  const [sheet, setSheet] = useState<SheetId>(null);
  const [committed, setCommitted] = useState(false);
  const [journeyDone, setJourneyDone] = useState(0);

  useEffect(() => {
    if (!user || !dek || !id) return;
    getIdea(user.id, dek, id)
      .then((i) => {
        setIdea(i);
        if (i) {
          setCommitted(isCommitted(i.id));
          setJourneyDone(Object.keys(loadProofs(i.id)).length);
        }
      })
      .finally(() => setLoading(false));
  }, [user, dek, id]);

  const applyPatch = async (patch: Partial<IdeaContent>) => {
    if (!idea || !dek) return;
    const next: StoredIdea = { ...idea, ...patch };
    setIdea(next);
    await updateIdea(dek, idea.id, next);
  };

  const toggleCommit = () => {
    if (!idea) return;
    if (committed) { clearCommitment(); setCommitted(false); }
    else { commitToBuild(idea.id); setCommitted(true); }
  };

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center text-white/50">
        <LiveBackground />
        Loading…
      </div>
    );
  }
  if (!idea) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center gap-4 text-white/50">
        <LiveBackground />
        <p>Couldn't find that idea.</p>
        <Button onClick={() => navigate("/app")}>Back to your ideas</Button>
      </div>
    );
  }

  const brandTitle = displayTitle(idea.title);
  const tagline = displayTagline(idea);
  const shortId = idea.id.replace(/-/g, "").slice(0, 6).toUpperCase();

  return (
    <AppShell activeTab={null}>
      {/* Full-bleed backdrop for this screen — replaces the app-wide purple
         LiveBackground wash (still mounted behind it via AppShell) with the
         blueprint ink+grid so widescreen viewports read as one deliberate
         canvas instead of a narrow mobile column floating in empty space. */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" style={{ background: STUDIO.ink }}>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `repeating-linear-gradient(0deg, ${STUDIO.lineFaint} 0 1px, transparent 1px 34px), repeating-linear-gradient(90deg, ${STUDIO.lineFaint} 0 1px, transparent 1px 34px)`,
          }}
        />
        <div className="absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full" style={{ background: STUDIO.cyan, opacity: 0.08, filter: "blur(140px)" }} />
        <div className="absolute -bottom-40 -right-24 h-[560px] w-[560px] rounded-full" style={{ background: STUDIO.coral, opacity: 0.07, filter: "blur(150px)" }} />
      </div>

      <main
        className="container relative z-10 mx-auto flex max-w-lg flex-col gap-0 pb-16 pt-6 lg:max-w-6xl lg:grid lg:grid-cols-[400px_1fr] lg:items-start lg:gap-10 lg:pt-14"
        style={{ fontFamily: STUDIO.fontDisplay }}
      >
        {/* Blueprint panel — the website's own design language for this screen,
           deliberately distinct from the iOS-mirrored screens elsewhere in the
           app: an ink-navy technical schematic instead of a purple glass card,
           since Romiia's actual job is turning a raw idea into a proven plan. */}
        <div
          className="relative px-5 pb-5 pt-5 lg:sticky lg:top-10"
          style={{
            border: `1px solid ${STUDIO.line}`,
            background: `linear-gradient(180deg, ${STUDIO.panel}, ${STUDIO.ink})`,
          }}
        >
          <CornerBrackets />

          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate(-1)}
              className="flex h-8 w-8 items-center justify-center"
              style={{ border: `1px solid ${STUDIO.line}`, color: STUDIO.cyan }}
            >
              <ChevronLeft size={15} />
            </button>
            <span
              className="text-[10px] font-medium tracking-[0.22em]"
              style={{ fontFamily: STUDIO.fontMono, color: `${STUDIO.cyan}99` }}
            >
              IDEA · #{shortId}
            </span>
          </div>

          <h1
            className="mt-4 text-[30px] font-semibold leading-[1.1] lg:text-[36px]"
            style={{ color: STUDIO.text }}
          >
            {brandTitle}
          </h1>
          <p className="mt-1.5 text-[14px] leading-snug" style={{ color: STUDIO.textMuted, fontFamily: "inherit" }}>
            {tagline}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2.5">
            <Gauge label="DEMAND" value={idea.score} color={STUDIO.cyan} />
            <Gauge label="PROFIT" value={idea.monetizationPotential} color={STUDIO.coral} />
            <Gauge label="FEASIBLE" value={idea.potential} color={STUDIO.green} />
          </div>
        </div>

        {/* Right column on desktop (a single grid cell, so the sticky panel
           at left actually gets a partner column instead of every child
           becoming its own grid cell) — stacks normally below lg. */}
        <div className="mt-7 flex flex-col lg:mt-0">
        {/* Build path — a literal connected line down the page, since the
           product's whole premise is a concrete path from idea to proof. */}
        <div className="relative flex flex-col gap-3 pl-8 lg:pl-9">
          <div
            className="absolute left-[11px] top-2 bottom-2 w-px"
            style={{ background: `linear-gradient(${STUDIO.cyan}66, ${STUDIO.cyan}0D)` }}
          />

          <PathRow
            icon={committed ? <Check size={15} /> : <Flag size={14} />}
            title={committed ? "You're building this" : "Build this one"}
            subtitle={committed ? "It's your focus on Home — tap to stop" : "Make it your daily focus on Home"}
            accent={STUDIO.coral}
            active={committed}
            onClick={toggleCommit}
          />

          <PathRow
            icon={<Sparkles size={15} />}
            title="Landing Page & Build Kit"
            subtitle="Preview your page and build your MVP"
            accent={STUDIO.cyan}
            onClick={() => setSheet("build")}
          />

          <PathRow
            icon={<Flag size={14} />}
            title="Build journey"
            subtitle={`${journeyDone} of ${MILESTONES.length} steps proven`}
            accent={STUDIO.green}
            onClick={() => setSheet("journey")}
            trailing={
              <span className="flex flex-col items-end gap-1">
                <span className="text-[12px] font-semibold" style={{ color: STUDIO.text, fontFamily: STUDIO.fontMono }}>
                  {journeyDone}/{MILESTONES.length}
                </span>
                <span className="h-[3px] w-14 overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                  <span
                    className="block h-full"
                    style={{ width: `${Math.max(6, (journeyDone / MILESTONES.length) * 100)}%`, background: STUDIO.green }}
                  />
                </span>
              </span>
            }
          />

          <PathRow
            icon={<Zap size={15} />}
            title="Romiia Agent"
            subtitle="Publish, verify progress & plan your next move"
            accent={STUDIO.cyan}
            onClick={() => setSheet("agent")}
          />

          <div className="relative">
            <span
              className="absolute -left-[21px] top-[19px] h-[9px] w-[9px] rotate-45 border"
              style={{ borderColor: STUDIO.cyan, background: STUDIO.ink }}
            />
            <ValidateCard idea={idea} />
          </div>

          <PathRow
            icon={<Layers size={15} />}
            title="Strategy"
            subtitle="Pitch, moat & next move"
            accent={STUDIO.cyan}
            onClick={() => setSheet("strategy")}
          />

          <PathRow
            icon={<FileText size={15} />}
            title="Breakdown"
            subtitle="Description & monetization"
            accent={STUDIO.green}
            onClick={() => setSheet("breakdown")}
          />
        </div>

        <div className="h-6" />

        {/* Chat — a console/terminal panel rather than a rounded pill, so it
           reads as "open a channel" instead of just another list row. */}
        <button
          onClick={() => setSheet("chat")}
          className="flex h-[54px] w-full items-center justify-center gap-2.5 text-[15px] font-semibold"
          style={{
            fontFamily: STUDIO.fontMono,
            color: STUDIO.text,
            border: `1px solid ${STUDIO.line}`,
            background: STUDIO.panelSoft,
          }}
        >
          <MessageCircle size={15} style={{ color: STUDIO.cyan }} />
          <span style={{ color: STUDIO.cyan }}>&gt;</span> chat with this idea
        </button>
        </div>
      </main>

      <BuildSheet open={sheet === "build"} onClose={() => setSheet(null)} idea={idea} />
      <JourneySheet open={sheet === "journey"} onClose={() => { setSheet(null); setJourneyDone(Object.keys(loadProofs(idea.id)).length); }} idea={idea} />
      <StrategySheet open={sheet === "strategy"} onClose={() => setSheet(null)} idea={idea} />
      <BreakdownSheet open={sheet === "breakdown"} onClose={() => setSheet(null)} idea={idea} />
      <AgentSheet open={sheet === "agent"} onClose={() => setSheet(null)} idea={idea} />
      <ChatSheet open={sheet === "chat"} onClose={() => setSheet(null)} idea={idea} onPatch={applyPatch} />
    </AppShell>
  );
}

// ---------------------------------------------------------------------------
// Blueprint building blocks — signature look for this screen (see STUDIO in
// lib/theme.ts for the rationale). Small, self-contained, reused across the
// header and the build path below.
// ---------------------------------------------------------------------------

function CornerBrackets() {
  const arm = "14px";
  const base: React.CSSProperties = { position: "absolute", width: arm, height: arm, borderColor: STUDIO.cyan, opacity: 0.6 };
  return (
    <>
      <span style={{ ...base, top: -1, left: -1, borderTop: "1.5px solid", borderLeft: "1.5px solid" }} />
      <span style={{ ...base, top: -1, right: -1, borderTop: "1.5px solid", borderRight: "1.5px solid" }} />
      <span style={{ ...base, bottom: -1, left: -1, borderBottom: "1.5px solid", borderLeft: "1.5px solid" }} />
      <span style={{ ...base, bottom: -1, right: -1, borderBottom: "1.5px solid", borderRight: "1.5px solid" }} />
    </>
  );
}

/** A technical readout instead of a stacked progress bar — counts up on
 *  mount so the numbers feel measured rather than just printed. */
function Gauge({ label, value, color }: { label: string; value: number; color: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const duration = 650;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(value * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const ticks = 10;
  const filled = Math.round((value / 100) * ticks);

  return (
    <div className="flex flex-col gap-2 px-2.5 py-2.5" style={{ border: `1px solid ${STUDIO.line}`, background: STUDIO.lineFaint }}>
      <span className="text-[9px] font-medium tracking-[0.16em]" style={{ fontFamily: STUDIO.fontMono, color: STUDIO.textFaint }}>
        {label}
      </span>
      <span className="text-[24px] font-semibold leading-none" style={{ color: STUDIO.text }}>{display}</span>
      <div className="flex gap-[3px]">
        {Array.from({ length: ticks }).map((_, i) => (
          <span key={i} className="h-[4px] flex-1" style={{ background: i < filled ? color : "rgba(255,255,255,0.08)" }} />
        ))}
      </div>
    </div>
  );
}

/** One node on the build path — a diamond marker on the connecting line plus
 *  a squared-off panel row (deliberately not a rounded pill, to keep the
 *  technical/blueprint read consistent with the header). */
// Hovering any row slides a soft highlight from wherever it last was into
// this one — one shared motion element (layoutId) handing off between rows,
// same technique as PillTabBar and TabBar's active-pill, applied to hover
// instead of selection here (the "Animated Card Background" case from
// motion-primitives.com/docs/animated-background).
function PathRow({
  icon, title, subtitle, accent, trailing, onClick, active,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  accent: string;
  trailing?: React.ReactNode;
  onClick: () => void;
  active?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div className="relative">
      <span
        className="absolute -left-[21px] top-1/2 h-[9px] w-[9px] -translate-y-1/2 rotate-45 border"
        style={{ borderColor: accent, background: STUDIO.ink }}
      />
      <button
        onClick={onClick}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className="relative flex w-full items-center gap-3 overflow-hidden px-3.5 py-3 text-left"
        style={{ border: `1px solid ${active ? accent : STUDIO.line}`, background: active ? `${accent}14` : STUDIO.panelSoft }}
      >
        {hovered && !active && (
          <motion.span
            layoutId="path-row-hover"
            className="absolute inset-0"
            style={{ background: `${accent}12` }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
          />
        )}
        <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center" style={{ border: `1px solid ${accent}55`, color: accent }}>
          {icon}
        </span>
        <span className="relative z-10 min-w-0 flex-1">
          <span className="block truncate text-[14.5px] font-semibold" style={{ color: STUDIO.text }}>{title}</span>
          <span className="block truncate text-[11.5px]" style={{ color: STUDIO.textMuted, fontFamily: "system-ui, sans-serif" }}>{subtitle}</span>
        </span>
        <span className="relative z-10">{trailing ?? <ChevronRight size={13} style={{ color: STUDIO.textFaint }} />}</span>
      </button>
    </div>
  );
}

/** Generated titles are usually "Brand: catchy phrase" — show just the brand,
 *  matching ResultScreen.displayTitle exactly. */
function displayTitle(title: string): string {
  const m = title.match(/[:—–|]/);
  if (m && m.index !== undefined) {
    const brand = title.slice(0, m.index).trim();
    if (brand) return brand;
  }
  return title;
}

function displayTagline(idea: IdeaContent): string {
  const m = idea.title.match(/[:—–|]/);
  if (m && m.index !== undefined) {
    const after = idea.title.slice(m.index + 1).trim();
    if (after) return capWords(after);
  }
  const cleaned = idea.tagline.trim();
  if (cleaned) return capWords(cleaned);
  return capWords(idea.ideaDescription.split(/\n/)[0] || "High-signal idea, instantly.");
}
function capWords(s: string, max = 6): string {
  return s.split(" ").slice(0, max).join(" ").replace(/[ ,.;:—–-]+$/, "");
}

// ---------------------------------------------------------------------------
// Build sheet
// ---------------------------------------------------------------------------

// Web port of BuildItView.swift — same header copy, same 3 collapsible
// sections in the same order: starter-code ("YOUR FULL APP — RUN IT LIVE"),
// "Your v1 — the core" (mvpFeatures numbered list), "Paste into your app
// builder" (builderPrompt + Copy + Lovable/Base44/v0 links). The website's
// simpler single-HTML-page generator stands in for iOS's multi-file React
// pipeline in the "full app" section — same section, same copy, honestly
// simpler engine underneath (documented in memory).
function BuildSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [kit, setKit] = useState<BuildKit | null>(null);
  const [kitLoading, setKitLoading] = useState(true);

  const [html, setHtml] = useState<string | null>(null);
  const [genCode, setGenCode] = useState(false);
  const [openCode, setOpenCode] = useState(false);
  const [openV1, setOpenV1] = useState(false);
  const [openPrompt, setOpenPrompt] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!open || kit) return;
    setKitLoading(true);
    loadBuildKit(idea, idea.id)
      .then(setKit)
      .catch(() => setKit(null))
      .finally(() => setKitLoading(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadCode = async (force = false) => {
    setGenCode(true);
    setError(null);
    try {
      setHtml(await landingPageHTML(idea, idea.id, force));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't build the page.");
    } finally {
      setGenCode(false);
    }
  };

  const toggleCodeSection = () => {
    const willOpen = !openCode;
    setOpenCode(willOpen);
    if (willOpen && !html) loadCode();
  };

  const publish = async () => {
    if (!html) return;
    setPublishing(true);
    setError(null);
    try {
      setPublishedUrl(await publishLandingPage(idea.id, html));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't publish.");
    } finally {
      setPublishing(false);
    }
  };

  const copyPrompt = () => {
    if (!kit?.builderPrompt) return;
    navigator.clipboard.writeText(kit.builderPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1600);
  };
  const copyCode = () => {
    if (!html) return;
    navigator.clipboard.writeText(html);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1600);
  };

  return (
    <Sheet open={open} onClose={onClose} title="" wide>
      <div className="-mt-2 mb-1 flex flex-col gap-0.5">
        <p className="text-[24px] font-semibold" style={{ backgroundImage: "linear-gradient(90deg, #7EE8FA, #A585A0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>
          Build It
        </p>
        <p className="text-[12px] font-semibold text-white/60">Ship a real MVP from this idea</p>
      </div>

      <div className="flex flex-col gap-3.5">
        {/* starterCodeSection — "YOUR FULL APP — RUN IT LIVE" */}
        <div className="flex flex-col gap-2.5">
          <button
            onClick={toggleCodeSection}
            className="flex items-center justify-between rounded-2xl px-4 py-3.5"
            style={{ background: BRAND.surface, border: "1px solid rgba(255,255,255,0.08)" }}
          >
            <span className="text-[12px] font-semibold tracking-wide text-white/70">YOUR FULL APP — RUN IT LIVE</span>
            {genCode ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : (
              <ChevronRight size={13} className={cn("text-white/50 transition-transform", openCode && "rotate-90")} />
            )}
          </button>

          {openCode && (
            genCode ? (
              <div className="flex h-[220px] flex-col items-center justify-center gap-3 rounded-2xl text-center" style={{ background: BRAND.surface }}>
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                <p className="text-[15px] font-semibold text-white/88">Building your app…</p>
                <p className="max-w-xs text-[12px] font-medium text-white/50">Give it a few seconds — writing a complete, working app.</p>
              </div>
            ) : !html ? (
              <button
                onClick={() => loadCode()}
                className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                style={{ background: "linear-gradient(90deg, #00D1FF, #7E70B4)" }}
              >
                <Sparkles size={16} />
                Generate the full app
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2">
                  <SmallButton onClick={() => setShowCode((s) => !s)}>{showCode ? "Preview" : "View code"}</SmallButton>
                  <SmallButton onClick={copyCode}>{copiedCode ? <><Check size={13} className="mr-1 inline" />Copied!</> : <><Copy size={13} className="mr-1 inline" />Copy all files</>}</SmallButton>
                </div>

                {!showCode ? (
                  <div className="overflow-hidden rounded-2xl" style={{ height: "50vh", border: `1px solid ${BRAND.stroke}` }}>
                    <iframe title="Runnable app preview" srcDoc={html} className="h-full w-full bg-white" sandbox="allow-scripts" />
                  </div>
                ) : (
                  <pre className="max-h-[50vh] overflow-auto rounded-2xl bg-black/40 p-4 text-xs text-white/60" style={{ border: `1px solid ${BRAND.stroke}` }}>
                    {html}
                  </pre>
                )}

                <button
                  onClick={() => window.open("about:blank", "_blank")?.document.write(html)}
                  className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                  style={{ background: "linear-gradient(90deg, #43E97B, #38F9D7)" }}
                >
                  ▶ Run app
                </button>

                <SmallButton onClick={publish} disabled={publishing} primary>{publishing ? "Publishing…" : "Publish live page"}</SmallButton>
                {publishedUrl && (
                  <Surface radius={14} className="flex items-center justify-between gap-3 px-3.5 py-3">
                    <a href={publishedUrl} target="_blank" rel="noreferrer" className="truncate text-sm underline" style={{ color: BRAND.cyan }}>
                      {publishedUrl}
                    </a>
                  </Surface>
                )}

                <button onClick={() => loadCode(true)} disabled={genCode} className="flex h-10 items-center justify-center gap-1.5 text-[13px] font-semibold text-white/60">
                  ↻ Regenerate
                </button>
              </div>
            )
          )}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        {/* "Your v1 — the core" */}
        <Dropdown title="Your v1 — the core" open={openV1} onToggle={() => setOpenV1((o) => !o)}>
          {kitLoading && !kit ? (
            <LoadingRow />
          ) : (
            <div className="flex flex-col gap-2.5">
              {(kit?.mvpFeatures ?? []).slice(0, 7).map((f, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-semibold text-white">{i + 1}</span>
                  <p className="text-[15px] font-medium text-white/90">{f}</p>
                </div>
              ))}
            </div>
          )}
        </Dropdown>

        {/* "Paste into your app builder" */}
        <Dropdown title="Paste into your app builder" open={openPrompt} onToggle={() => setOpenPrompt((o) => !o)}>
          {kitLoading && !kit ? (
            <LoadingRow />
          ) : (
            <div className="flex flex-col gap-3">
              <p className="whitespace-pre-line rounded-2xl bg-black/30 p-3.5 text-[14px] text-white/86" style={{ border: "1px solid rgba(255,255,255,0.10)" }}>
                {kit?.builderPrompt || "Couldn't build a prompt right now."}
              </p>
              <button
                onClick={copyPrompt}
                className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold text-white"
                style={{ background: GRADIENTS.primaryButton }}
              >
                {copiedPrompt ? <Check size={16} /> : <Copy size={16} />}
                {copiedPrompt ? "Copied!" : "Copy build prompt"}
              </button>
              <div className="flex gap-2.5">
                {[["Lovable", "https://lovable.dev"], ["Base44", "https://base44.com"], ["v0", "https://v0.dev"]].map(([name, url]) => (
                  <a key={name} href={url} target="_blank" rel="noreferrer" className="flex-1 rounded-full py-2 text-center text-[13px] font-semibold text-white/85" style={{ background: "rgba(255,255,255,0.08)" }}>
                    {name}
                  </a>
                ))}
              </div>
            </div>
          )}
        </Dropdown>
      </div>
    </Sheet>
  );
}

function Dropdown({ title, open, onToggle, children }: { title: string; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5">
      <button onClick={onToggle} className="flex items-center justify-between rounded-2xl px-4 py-3.5" style={{ background: BRAND.surface, border: "1px solid rgba(255,255,255,0.08)" }}>
        <span className="text-[15px] font-semibold text-white">{title}</span>
        <ChevronRight size={13} className={cn("text-white/50 transition-transform", open && "rotate-90")} />
      </button>
      {open && <div className="px-1">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ValidateCard — INLINE expandable, matching GenerateView.swift's ValidateCard
// ---------------------------------------------------------------------------

function ValidateCard({ idea }: { idea: StoredIdea }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [tab, setTab] = useState<"reality" | "demand" | "cost">("reality");
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setResult(await validateIdea(idea));
      setLoaded(true);
    } catch {
      // headerButton's retry row lets them try again
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!loaded && !loading) load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-2.5">
      <button
        onClick={() => { if (!loaded && !loading) load(); setOpen((o) => !o); }}
        className="flex items-center gap-2 rounded-[18px] px-4 py-3.5"
        style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)" }}
      >
        <ShieldCheck size={15} className="text-white" />
        <span className="text-[14px] font-semibold text-white">Validate</span>
        <span className="flex-1" />
        {loading ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        ) : (
          <ChevronRight size={13} className={cn("text-white/70 transition-transform", open && "rotate-90")} />
        )}
      </button>

      {open && (
        <div className="flex flex-col gap-3.5 rounded-2xl p-3.5" style={{ background: "rgba(0,0,0,0.28)" }}>
          <PillTabBar
            tabs={[
              { id: "reality", label: "Reality" },
              { id: "demand", label: "Demand" },
              { id: "cost", label: "Cost" },
            ]}
            value={tab}
            onChange={(t) => setTab(t as "reality" | "demand" | "cost")}
          />

          {!result && loading && <LoadingRow />}
          {!result && !loading && <RetryRow onClick={load} />}

          {result && tab === "reality" && (
            <div className="flex flex-col gap-3">
              <FieldLabel icon={<Users size={12} />} color={BRAND.cyan}>Competition</FieldLabel>
              <p className="whitespace-pre-line text-[13px] font-medium text-white/85">{result.competition}</p>
              <FieldLabel icon={<DollarSign size={12} />} color={BRAND.green}>Money path</FieldLabel>
              <p className="text-[13px] font-medium text-white/85">{result.monetization}</p>
              {result.successRate && (
                <>
                  <FieldLabel icon={<ArrowUpRight size={12} />} color={BRAND.cyan}>Success rate</FieldLabel>
                  <p className="text-[13px] font-medium text-white/85">{result.successRate}</p>
                </>
              )}
            </div>
          )}

          {result && tab === "demand" && (
            <div className="flex flex-col gap-3">
              <FieldLabel icon={<Flag size={12} />} color={BRAND.lavender}>Demand</FieldLabel>
              <p className="text-[13px] font-medium text-white/85">{result.demand}</p>
              {result.channel && (
                <div>
                  <FieldLabel icon={<MapPin size={12} />} color="#A44CFF">Test it here</FieldLabel>
                  <a href={result.url || "#"} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold underline" style={{ color: BRAND.cyan }}>
                    {result.channel} <ArrowUpRight size={11} />
                  </a>
                </div>
              )}
              {result.post && (
                <div>
                  <FieldLabel icon={<MessageSquare size={12} />} color={BRAND.lavender}>Post this</FieldLabel>
                  <p className="mt-1 text-[13px] font-medium text-white/90">{result.post}</p>
                  <button
                    onClick={() => { navigator.clipboard.writeText(result.post); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? "Copied!" : "Copy post"}
                  </button>
                </div>
              )}
              {result.risks.length > 0 && (
                <div>
                  <FieldLabel icon={<Bookmark size={12} />} color={BRAND.amber}>Risks & real-world impact</FieldLabel>
                  <div className="mt-1 flex flex-col gap-1.5">
                    {result.risks.map((r, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.amber }} />
                        <p className="text-[13px] font-medium text-white/88">{r}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {result && tab === "cost" && (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-white/70">Estimated build cost</span>
                <span className="text-[16px] font-semibold text-white">{result.cost.total || "—"}</span>
              </div>
              {result.cost.items.map((it, i) => (
                <div key={i} className="flex items-start justify-between gap-3 border-t border-white/10 pt-2 first:border-0 first:pt-0">
                  <div>
                    <p className="text-[13px] font-semibold text-white/90">{it.label}</p>
                    <p className="text-[11.5px] text-white/50">{it.note}</p>
                  </div>
                  <span className="shrink-0 text-[13px] font-semibold text-white/85">{it.cost}</span>
                </div>
              ))}
              {result.cost.monthlyTotal && (
                <div className="flex items-baseline justify-between border-t border-white/10 pt-2">
                  <span className="text-[13px] font-semibold text-white/70">Monthly to keep it running</span>
                  <span className="text-[14px] font-semibold text-white">{result.cost.monthlyTotal}</span>
                </div>
              )}
              {result.cost.founderNote && <p className="text-[12.5px] italic text-white/55">{result.cost.founderNote}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FieldLabel({ icon, color, children }: { icon: React.ReactNode; color: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span style={{ color }}>{icon}</span>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-white/60">{children}</span>
    </div>
  );
}
function LoadingRow() {
  return (
    <div className="flex items-center gap-2 py-2">
      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      <span className="text-[12px] font-semibold text-white/60">Analyzing…</span>
    </div>
  );
}
function RetryRow({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-11 items-center justify-center gap-1.5 rounded-full bg-white/10 text-[13px] font-semibold text-white">
      Tap to load
    </button>
  );
}

// ---------------------------------------------------------------------------
// Build Journey sheet — phase-grouped, matching BuildJourneySheet.swift
// ---------------------------------------------------------------------------

function JourneySheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [proofs, setProofs] = useState<Record<string, Proof>>(() => loadProofs(idea.id));
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [verifying, setVerifying] = useState<Set<string>>(new Set());
  const done = MILESTONES.filter((m) => proofs[m.id] && isValidProof(proofs[m.id].value, m.proof)).length;

  useEffect(() => {
    if (open) {
      const p = loadProofs(idea.id);
      setProofs(p);
      const d: Record<string, string> = {};
      for (const m of MILESTONES) d[m.id] = p[m.id]?.value ?? "";
      setDrafts(d);
    }
  }, [open, idea.id]);

  const markDone = (m: Milestone) => {
    const value = (drafts[m.id] || "").trim();
    if (!isValidProof(value, m.proof)) return;
    setProof(idea.id, m.id, value, proofs[m.id]?.verified ?? false);
    setProofs(loadProofs(idea.id));
    recordActivity();
  };

  const verify = async (m: Milestone) => {
    const value = drafts[m.id] || "";
    if (!value) return;
    setVerifying((s) => new Set(s).add(m.id));
    const ok = await verifyLink(value);
    setProof(idea.id, m.id, value, ok);
    setProofs(loadProofs(idea.id));
    setVerifying((s) => { const n = new Set(s); n.delete(m.id); return n; });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Build journey" wide>
      <div className="flex flex-col gap-1 pb-3">
        <p className="text-[13px] font-semibold text-white/60">
          {done === MILESTONES.length ? "Launched — every step proven 🎉" : `${done} of ${MILESTONES.length} steps proven`}
        </p>
        <div className="mt-2 h-[10px] w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full" style={{ width: `${Math.max(3, (done / MILESTONES.length) * 100)}%`, background: GRADIENTS.success }} />
        </div>
      </div>

      <div className="flex flex-col gap-6">
        {PHASES.map((phase) => (
          <div key={phase} className="flex flex-col gap-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-white/40">{phase}</p>
            {MILESTONES.filter((m) => m.phase === phase).map((m) => {
              const isDone = !!proofs[m.id] && isValidProof(proofs[m.id].value, m.proof);
              const draft = drafts[m.id] || "";
              const draftValid = isValidProof(draft, m.proof);
              const Icon = MILESTONE_ICONS[m.icon] ?? Circle;
              return (
                <div key={m.id} className="flex flex-col gap-2.5">
                  <div className="flex items-start gap-3">
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                      style={isDone ? { background: GRADIENTS.success } : { background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.18)" }}
                    >
                      {isDone ? <Check size={13} className="text-black/80" /> : <Icon size={13} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-[15px] font-semibold", isDone ? "text-white/90 line-through decoration-white/40" : "text-white")}>{m.title}</p>
                      <p className="text-[12.5px] text-white/55">{m.detail}</p>
                    </div>
                    <button
                      onClick={() => markDone(m)}
                      disabled={!draftValid}
                      className="shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-40"
                      style={{ background: draftValid ? GRADIENTS.primaryButton : "rgba(255,255,255,0.10)" }}
                    >
                      {isDone ? "Update" : "Mark done"}
                    </button>
                  </div>
                  <Input
                    placeholder={m.proofPrompt}
                    value={draft}
                    onChange={(e) => setDrafts((d) => ({ ...d, [m.id]: e.target.value }))}
                    className="ml-10 w-auto"
                  />
                  {(m.proof === "link" || isDone) && (
                    <div className="ml-10 flex items-center gap-2">
                      {m.proof === "link" && draft && (
                        <button
                          onClick={() => verify(m)}
                          disabled={verifying.has(m.id)}
                          className="rounded-full bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-white/85 disabled:opacity-50"
                        >
                          {verifying.has(m.id) ? "Checking…" : "Verify link"}
                        </button>
                      )}
                      {proofs[m.id]?.verified && <span className="text-[11px] font-semibold" style={{ color: BRAND.green }}>✓ link confirmed live</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Strategy sheet — Pitch / Moat / Next Move, matching HistoryInsightTabsSheet
// ---------------------------------------------------------------------------

function StrategySheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [tab, setTab] = useState<"pitch" | "moat" | "next">("pitch");
  const [dd, setDd] = useState<DeepDive | null>(null);
  const [loadingDd, setLoadingDd] = useState(false);
  const [move, setMove] = useState<CoPilotMove | null>(null);
  const [loadingMove, setLoadingMove] = useState(false);
  const [momentum, setMomentum] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMomentum(getMomentum(idea.id));
    if (!dd && !loadingDd) {
      setLoadingDd(true);
      loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false));
    }
    if (!move && !loadingMove) {
      setLoadingMove(true);
      loadMove(idea, idea.id).then(setMove).finally(() => setLoadingMove(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const markMoveDone = async () => {
    setLoadingMove(true);
    const next = await completeMoveAndPlanNext(idea, idea.id);
    setMove(next);
    setMomentum(getMomentum(idea.id));
    setLoadingMove(false);
    recordActivity();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Strategy" wide>
      <div className="flex flex-col gap-4">
        <PillTabBar
          tabs={[
            { id: "pitch", label: "Pitch", icon: <Sparkle size={12} /> },
            { id: "moat", label: "Moat", icon: <ShieldCheck size={12} /> },
            { id: "next", label: "Next Move", icon: <Zap size={12} /> },
          ]}
          value={tab}
          onChange={(t) => setTab(t as "pitch" | "moat" | "next")}
        />

        <div className="rounded-2xl p-4" style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)" }}>
          {tab === "next" ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Zap size={14} style={{ color: BRAND.blue }} />
                <span className="text-[15px] font-semibold text-white">Do this next</span>
                <span className="flex-1" />
                {momentum > 0 && <span className="text-[12px] font-semibold text-white/80">🔥 {momentum} done</span>}
              </div>
              {loadingMove && !move && <LoadingRow />}
              {move && (
                <>
                  <p className="text-[15px] font-semibold text-white">{move.move}</p>
                  <p className="text-[12.5px] text-white/60">{move.why}</p>
                  <div className="rounded-xl bg-white/[0.05] p-3">
                    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-white/50">{move.deliverableLabel}</p>
                    <p className="text-[13px] text-white/90">{move.deliverable}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { navigator.clipboard.writeText(move.deliverable); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                      className="flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-semibold text-white"
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      {copied ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={markMoveDone}
                      disabled={loadingMove}
                      className="rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50"
                      style={{ background: GRADIENTS.success }}
                    >
                      {loadingMove ? "Planning…" : "Done — plan next"}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : loadingDd && !dd ? (
            <LoadingRow />
          ) : dd ? (
            <div className="flex flex-col gap-2.5">
              {(tab === "pitch" ? dd.pitch : dd.moat).map((p, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.lavender }} />
                  <p className="text-[13.5px] font-medium text-white/90">{p}</p>
                </div>
              ))}
            </div>
          ) : (
            <RetryRow onClick={() => { setLoadingDd(true); loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false)); }} />
          )}
        </div>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Breakdown sheet — Idea / Monetize, matching HistoryDetailsTabsSheet
// ---------------------------------------------------------------------------

function BreakdownSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [tab, setTab] = useState<"description" | "monetization">("description");
  const [dd, setDd] = useState<DeepDive | null>(null);
  const [loadingDd, setLoadingDd] = useState(false);

  useEffect(() => {
    if (!open || dd || loadingDd) return;
    setLoadingDd(true);
    loadDeepDive(idea, idea.id).then(setDd).finally(() => setLoadingDd(false));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Sheet open={open} onClose={onClose} title="Idea Breakdown" wide>
      <div className="flex flex-col gap-4">
        <PillTabBar
          tabs={[
            { id: "description", label: "Idea", icon: <Sparkle size={12} /> },
            { id: "monetization", label: "Monetize", icon: <DollarSign size={12} /> },
          ]}
          value={tab}
          onChange={(t) => setTab(t as "description" | "monetization")}
        />
        <div className="rounded-2xl p-4" style={{ background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.12)" }}>
          {loadingDd && !dd && <LoadingRow />}
          {dd && (
            <div className="flex flex-col gap-2.5">
              {(tab === "description" ? dd.description : dd.monetization).map((p, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 h-[5px] w-[5px] shrink-0 rounded-full" style={{ background: BRAND.green }} />
                  <p className="text-[13.5px] font-medium text-white/90">{p}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Romiia Agent sheet — copy matched to RomiiaAgentSheet.swift
// ---------------------------------------------------------------------------

function AgentSheet({ open, onClose, idea }: { open: boolean; onClose: () => void; idea: StoredIdea }) {
  const [running, setRunning] = useState(false);
  const [runs, setRuns] = useState<AgentRun[]>(() => loadAgentRuns(idea.id).reverse());

  const run = async () => {
    setRunning(true);
    try {
      await runAgent(idea);
      setRuns(loadAgentRuns(idea.id).reverse());
    } finally {
      setRunning(false);
    }
  };

  const last = runs[0];

  return (
    <Sheet open={open} onClose={onClose} title="Romiia Agent">
      <p className="mb-4 -mt-2 truncate text-[12.5px] font-semibold text-white/55">{idea.title}</p>
      <div className="flex flex-col gap-4">
        <Surface radius={18} className="flex flex-col gap-2 p-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} style={{ color: BRAND.blue }} />
            <span className="text-[13.5px] font-semibold text-white">It never fakes proof</span>
          </div>
          <p className="text-[12.5px] font-medium text-white/65">
            Each run checks in on your build, publishes your landing page when there's something new, and plans
            your next move. A milestone only gets marked done when Romiia can verify it itself — like fetching a
            live link. Everything that needs a real person (talking to users, revenue, a repeat customer) still
            needs you.
          </p>
        </Surface>

        <button
          onClick={run}
          disabled={running}
          className="flex h-[52px] w-full items-center justify-center gap-2.5 rounded-full text-[16px] font-semibold text-white disabled:opacity-60"
          style={{ background: GRADIENTS.agent }}
        >
          {running ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Zap size={16} />}
          {running ? "Checking in…" : "Run Agent"}
        </button>

        {last && (
          <Surface radius={18} className="flex flex-col gap-2.5 p-3.5">
            <p className="text-[11px] font-bold tracking-wide" style={{ color: BRAND.lavender }}>THIS RUN</p>
            {last.verifiedMilestoneIDs.length === 0 && !last.publishedURL && !last.nextMoveTitle && (
              <p className="text-[13px] font-medium text-white/65">Nothing new to verify or publish yet — check back after you've made progress.</p>
            )}
            {last.verifiedMilestoneIDs.length > 0 && (
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={15} style={{ color: BRAND.green }} className="mt-0.5 shrink-0" />
                <span className="text-[13.5px] font-semibold text-white/92">Put up a landing page</span>
              </div>
            )}
            {last.publishedURL && (
              <div
                className="flex cursor-pointer items-start gap-2.5"
                onClick={() => navigator.clipboard.writeText(last.publishedURL!)}
              >
                <ArrowUpRight size={15} style={{ color: BRAND.cyan }} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-white/92">Landing page published</p>
                  <p className="truncate text-[11.5px] font-medium text-white/50">{last.publishedURL}</p>
                </div>
              </div>
            )}
            {last.nextMoveTitle && (
              <div className="flex items-start gap-2.5">
                <Zap size={15} style={{ color: BRAND.amber }} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11.5px] font-semibold text-white/55">Next move:</p>
                  <p className="text-[13.5px] font-semibold text-white">{last.nextMoveTitle}</p>
                  {last.nextMoveWhy && <p className="text-[12px] font-medium text-white/60">{last.nextMoveWhy}</p>}
                </div>
              </div>
            )}
          </Surface>
        )}

        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-bold tracking-wide text-white/50">RECENT ACTIVITY</p>
          {runs.length === 0 ? (
            <p className="text-[12.5px] font-medium text-white/50">Run the agent to see what it does here.</p>
          ) : (
            runs.slice(0, 20).map((r, i) => (
              <div key={i} className="flex items-start gap-2.5 py-1">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/15" />
                <div>
                  <p className="text-[11.5px] font-semibold text-white/50">{new Date(r.date).toLocaleString()}</p>
                  <p className="text-[13px] font-medium text-white/85">{summaryLine(r)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Sheet>
  );
}

function summaryLine(run: AgentRun): string {
  const parts: string[] = [];
  if (run.verifiedMilestoneIDs.length > 0) parts.push(`Verified ${run.verifiedMilestoneIDs.length} milestone${run.verifiedMilestoneIDs.length === 1 ? "" : "s"}`);
  if (run.publishedURL) parts.push("Published landing page");
  if (run.nextMoveTitle) parts.push("Planned next move");
  return parts.length ? parts.join(" · ") : "Checked in — no changes yet";
}

// ---------------------------------------------------------------------------
// Chat sheet
// ---------------------------------------------------------------------------

function ChatSheet({
  open, onClose, idea, onPatch,
}: {
  open: boolean; onClose: () => void; idea: StoredIdea; onPatch: (patch: Partial<IdeaContent>) => Promise<void>;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [pendingPatch, setPendingPatch] = useState<{ patch: Partial<IdeaContent> } | null>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    const history = messages;
    setMessages((m) => [...m, { role: "user", content: text }]);
    setSending(true);
    try {
      const res = await chatWithIdea(idea, history, text);
      setMessages((m) => [...m, { role: "assistant", content: res.reply }]);
      if (res.patch && Object.keys(res.patch).length) setPendingPatch({ patch: res.patch });
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Something went wrong — try again." }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Chat About: ${idea.title}`} wide>
      <div className="flex flex-col gap-3">
        <div className="flex min-h-[280px] flex-col gap-3 rounded-2xl p-4" style={{ border: `1px solid ${BRAND.stroke}` }}>
          {messages.length === 0 && <p className="text-sm text-white/45">Ask anything, or tell it what to change about the idea.</p>}
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn("max-w-[85%] rounded-2xl px-4 py-2 text-sm text-white", m.role === "user" ? "self-end" : "self-start bg-white/[0.06]")}
              style={m.role === "user" ? { background: GRADIENTS.primaryButton } : undefined}
            >
              {m.content}
            </div>
          ))}
          {pendingPatch && (
            <Surface radius={14} className="self-start p-3.5">
              <p className="mb-2 text-xs font-semibold text-white/50">Proposed change</p>
              <pre className="mb-2 max-w-md overflow-auto text-xs text-white/70">{JSON.stringify(pendingPatch.patch, null, 2)}</pre>
              <div className="flex gap-2">
                <SmallButton primary onClick={async () => { await onPatch(pendingPatch.patch); setPendingPatch(null); }}>Apply</SmallButton>
                <SmallButton onClick={() => setPendingPatch(null)}>Dismiss</SmallButton>
              </div>
            </Surface>
          )}
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message your idea's cofounder chat…"
            className="min-h-[44px]"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          />
          <SmallButton onClick={send} disabled={sending} primary>Send</SmallButton>
        </div>
      </div>
    </Sheet>
  );
}

function SmallButton({
  children, onClick, disabled, primary,
}: {
  children: React.ReactNode; onClick?: () => void; disabled?: boolean; primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="rounded-full px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      style={primary ? { background: GRADIENTS.primaryButton } : { background: "rgba(255,255,255,0.08)" }}
    >
      {children}
    </button>
  );
}
