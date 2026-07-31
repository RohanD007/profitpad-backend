import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, HelpCircle, BookOpen, ShieldCheck, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { GradientText, Sheet, useEntranceStagger, usePressBounce } from "@/components/Brand";

// Verbatim port of SupportView.swift: Help & Support (FAQs, Documentation) +
// Legal (Privacy Policy, Terms of Use) rows, each opening the real sheet copy.
const FAQ: { q: string; a: string }[] = [
  { q: "How does Romiia create ideas?", a: "Describe a problem or tap a spark, and Romiia generates an original idea — honestly scored, tailored to your Founder Profile, with its own landing page designed just for it." },
  { q: "What do the scores mean?", a: "Every idea is rated 0–100 on Demand (will people want it and pay), Profit (can it make real money) and Feasibility (can a solo founder build it), plus an overall score. Tap “Why these scores?” for the reasoning and real companies that tried something similar — one from your country and one from abroad. Tap Re-evaluate anytime; scores can move as the idea sharpens." },
  { q: "What does “Build this one” do?", a: "It commits you to a single idea. That idea becomes your daily home on the Home tab, with your live score, a Build Journey and your next step front and centre — so you focus on building one thing instead of endlessly generating." },
  { q: "What is the Build Journey?", a: "A proof-based ladder of real milestones — Validate, Build, Launch, Revenue. Each step needs real proof: a live link the app actually checks, a number, or a written record — not just a checkbox. Only proven steps count, and they power your build streak." },
  { q: "How do I validate an idea?", a: "Open an idea and tap Validate. Reality shows named competitors, the money path and an honest success rate; Demand shows where to test it, a ready-to-post message and real-world risks; Cost shows live build costs plus the monthly cost to keep it running." },
  { q: "What are Strategy and Breakdown?", a: "Strategy gives your pitch, your moat and a Next-Move co-pilot that writes the actual outreach for you. Breakdown gives sharp 5-point reads on what the idea is and exactly how it makes money." },
  { q: "What is Landing Page & Build Kit?", a: "Preview the idea's landing page, generate a real runnable app you can tap through right inside Romiia, and copy the full code or a ready-to-paste builder prompt for tools like Lovable or v0." },
  { q: "How does “Chat with this idea” work?", a: "It's a cofounder that already knows your idea and your profile. Ask anything, tell it to change the idea or the page, or attach images and files — it reads them and applies changes for you." },
  { q: "What's the build streak, and will Romiia remind me?", a: "Your streak counts the days you take a real step — completing a journey step or logging a move. Do one thing a day to keep it alive." },
  { q: "What is the Founder Profile?", a: "Your name, skills, goal, time and constraints — so every idea and answer is tailored to you. Set it up once; change it anytime in Profile → Founder Profile." },
  { q: "Does my work sync across devices?", a: "Yes. Sign in with the same email on any device and your ideas and profile come with you. Your saved ideas are end-to-end encrypted, so only you can read them." },
  { q: "How do I favorite or delete an idea?", a: "In History, tap the heart to favorite or the trash icon to delete a row. The idea you're building is marked “BUILDING.”" },
];

const DOCS: { title: string; text: string }[] = [
  { title: "1) Create your account", text: "Sign up with your email. It keeps your ideas and profile synced to any device you sign in on — and your saved ideas are end-to-end encrypted." },
  { title: "2) Set up your Founder Profile", text: "Tell Romiia your name, skills, goal, time and constraints so every idea is made for you. Change it anytime in Profile → Founder Profile." },
  { title: "3) Generate an idea", text: "On the Generate tab, type the problem you want to solve in a sentence (or tap a spark) and hit Generate. You get an idea scored on Demand, Profit and Feasibility, plus a unique landing page." },
  { title: "4) Commit to one — “Build this one”", text: "Open an idea and tap “Build this one.” It becomes your focus on the Home tab, where your live score, Build Journey and next step live." },
  { title: "5) Prove your steps", text: "Open Build Journey and work the ladder — Validate, Build, Launch, Revenue. Each step needs real proof: a live link the app checks, a number, or a written record." },
  { title: "6) Validate, strategize, cost it out", text: "Use Validate for the reality check, demand test and live build + running costs; Strategy for your pitch, moat and Next-Move co-pilot; Breakdown for a sharp read on the idea and how it earns." },
  { title: "7) Preview & build the MVP", text: "Open Landing Page & Build Kit to preview the page, generate a runnable app you can tap through in-app, and copy the full code or a builder prompt for tools like Lovable or v0." },
  { title: "8) Chat with your idea", text: "Ask for advice or changes, or attach images and files. Your AI cofounder applies edits to the idea and rebuilds the landing page automatically." },
  { title: "9) Keep your build streak", text: "Take one real step a day — complete a journey step or log a move — to keep your streak alive." },
];

const PRIVACY_SECTIONS: { title: string; text: string }[] = [
  { title: "What we collect", text: "Account: your email address, used to sign you in and sync your ideas. Your content: the ideas you generate and chats you create. We don't collect precise location on web." },
  { title: "How it's protected", text: "Your saved ideas are end-to-end encrypted: they're encrypted on your device with a key derived from your password, so they sync across your devices but cannot be read by us or anyone else." },
  { title: "AI processing", text: "The prompts you submit are sent to third-party AI providers to generate ideas, scores, landing pages, and chat replies. Don't include sensitive personal information in prompts." },
  { title: "What we don't do", text: "We don't sell your data, and we don't show third-party ads inside the app." },
  { title: "Your control", text: "You can delete any idea at any time, and permanently delete your entire account and data from Profile → Account Settings." },
];

const TERMS_SECTIONS: { title: string; text: string }[] = [
  { title: "Using Romiia", text: "Romiia helps you generate and develop business ideas. You're responsible for how you use what you create, and for keeping your account secure." },
  { title: "AI-generated content", text: "Ideas, scores, and landing pages are AI-generated suggestions — not professional, legal, financial, or business advice. Validate independently before acting. Patent and market signals are estimates, not guarantees." },
  { title: "Your content", text: "You own the ideas you create. You agree not to use Romiia to generate unlawful, harmful, or infringing content." },
  { title: "No warranty", text: "The app is provided \"as is,\" without warranties. We aren't liable for decisions made based on generated content or for any service interruptions." },
  { title: "Changes", text: "We may update these terms as the app evolves. Continued use means you accept the current version." },
];

type SheetId = "faq" | "docs" | "privacy" | "terms" | null;

export default function Support() {
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<SheetId>(null);
  const mainRef = useRef<HTMLElement>(null);
  useEntranceStagger(mainRef, ".support-reveal", []);

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6">
        <button onClick={() => navigate("/app/profile")} className="support-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={18} />
        </button>
        <span className="support-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Help center</span>
        <h1 className="support-reveal mb-6 text-[32px] font-semibold tracking-tight">
          <GradientText gradient="linear-gradient(90deg, #A79BD0, #A585A0)">Support</GradientText>
        </h1>

        <section className="support-reveal mb-5">
          <p className="mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-white/50">Help & Support</p>
          <div className="flex flex-col gap-2.5">
            <SupportRow icon={<HelpCircle size={19} />} colors={["#A79BD0", "#A585A0"]} title="FAQs" subtitle="Ideas, scores, validate, build, chat & sync" onClick={() => setSheet("faq")} />
            <SupportRow icon={<BookOpen size={19} />} colors={["#7EE8FA", "#7E70B4"]} title="Documentation" subtitle="Setup steps and getting started" onClick={() => setSheet("docs")} />
          </div>
        </section>

        <section className="support-reveal mb-6">
          <p className="mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-white/50">Legal</p>
          <div className="flex flex-col gap-2.5">
            <SupportRow icon={<ShieldCheck size={19} />} colors={["#7EE8FA", "#7E70B4"]} title="Privacy Policy" subtitle="What we collect and how it's protected" onClick={() => setSheet("privacy")} />
            <SupportRow icon={<FileText size={19} />} colors={["#A79BD0", "#A585A0"]} title="Terms of Use" subtitle="The agreement for using Romiia" onClick={() => setSheet("terms")} />
          </div>
        </section>
      </main>

      <Sheet open={sheet === "faq"} onClose={() => setSheet(null)} title="FAQs">
        <div className="flex flex-col gap-3">
          {FAQ.map((f) => (
            <DocCard key={f.q} title={f.q} text={f.a} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "docs"} onClose={() => setSheet(null)} title="Getting Started">
        <div className="flex flex-col gap-3">
          {DOCS.map((d) => (
            <DocCard key={d.title} title={d.title} text={d.text} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "privacy"} onClose={() => setSheet(null)} title="Privacy Policy">
        <div className="flex flex-col gap-3">
          {PRIVACY_SECTIONS.map((s) => (
            <DocCard key={s.title} title={s.title} text={s.text} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "terms"} onClose={() => setSheet(null)} title="Terms of Use">
        <div className="flex flex-col gap-3">
          {TERMS_SECTIONS.map((s) => (
            <DocCard key={s.title} title={s.title} text={s.text} />
          ))}
        </div>
      </Sheet>
    </AppShell>
  );
}

function SupportRow({ icon, colors, title, subtitle, onClick }: { icon: React.ReactNode; colors: [string, string]; title: string; subtitle: string; onClick: () => void }) {
  const bounce = usePressBounce<HTMLButtonElement>();
  return (
    <button
      ref={bounce.ref}
      onClick={() => { bounce.onTap(); onClick(); }}
      className="flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left transition-colors hover:bg-white/[0.06]"
      style={{ background: "rgba(255,255,255,0.045)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[16px] text-white" style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})` }}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold text-white">{title}</p>
        <p className="truncate text-[12.5px] font-medium text-white/65">{subtitle}</p>
      </div>
      <ChevronRight size={14} className="shrink-0 text-white/30" />
    </button>
  );
}

function DocCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.06] p-3.5" style={{ border: "1px solid rgba(255,255,255,0.10)" }}>
      <p className="mb-1.5 text-[15px] font-semibold text-white">{title}</p>
      <p className="whitespace-pre-line text-[13px] text-white/70">{text}</p>
    </div>
  );
}
