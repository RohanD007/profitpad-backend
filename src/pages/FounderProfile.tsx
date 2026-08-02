import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronsUpDown, Check, Circle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  CONSTRAINT_OPTIONS,
  EMPTY_FOUNDER_PROFILE,
  fetchFounderProfile,
  GOAL_OPTIONS,
  saveFounderProfile,
  SKILL_OPTIONS,
  type FounderProfile,
} from "@/lib/founderProfile";
import { LiveBackground } from "@/components/LiveBackground";
import { AppShell } from "@/components/AppShell";
import { GradientText, Sheet, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS } from "@/lib/theme";

type ActiveSheet = "goal" | "skills" | "constraints" | null;

// Web port of FounderProfileView.swift — same field set, same order (name,
// goal, skills, constraints, time slider), and the app's picker-row + sheet
// pattern instead of always-visible chip clouds. Note: the iOS view's model
// also carries riskTolerance/preferredPlatforms, but its actual body never
// renders controls for them, so this mirrors that exactly and leaves both at
// their saved/default values rather than exposing extra web-only fields.
export default function FounderProfilePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<FounderProfile>(EMPTY_FOUNDER_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sheet, setSheet] = useState<ActiveSheet>(null);

  const mainRef = useRef<HTMLElement>(null);
  const saveBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".fp-reveal", [loading]);

  useEffect(() => {
    if (!user) return;
    fetchFounderProfile(user.id)
      .then((p) => { if (p) setProfile(p); })
      .finally(() => setLoading(false));
  }, [user]);

  const toggle = (key: "skills" | "constraints", v: string) => {
    setProfile((p) => ({
      ...p,
      [key]: p[key].includes(v) ? p[key].filter((x) => x !== v) : [...p[key], v],
    }));
  };

  const onSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await saveFounderProfile(user.id, profile);
      setSaved(true);
      setTimeout(() => navigate("/app/profile"), 500);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center text-white/50">
        <LiveBackground />
        Loading…
      </div>
    );
  }

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pb-24 pt-8">
        <button
          onClick={() => navigate("/app/profile")}
          className="fp-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="fp-reveal">
          <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Personalization</span>
          <h1 className="mb-2 text-[32px] font-semibold tracking-tight">
            <GradientText gradient={GRADIENTS.titleAlt}>Founder Profile</GradientText>
          </h1>
          <p className="mb-7 text-[14px] font-medium leading-relaxed text-white/70">
            The more Romiia knows about you, the more every idea and answer is made FOR you.
          </p>
        </div>

        <div className="flex flex-col gap-[18px]">
          <div className="fp-reveal">
            <Field
              label="Your name"
              value={profile.name}
              placeholder="What should we call you?"
              onChange={(v) => setProfile((p) => ({ ...p, name: v }))}
            />
          </div>

          <div className="fp-reveal">
            <PickerRow
              label="Your #1 goal right now"
              summary={profile.goal || "Choose your goal"}
              chosen={!!profile.goal}
              onClick={() => setSheet("goal")}
            />
          </div>

          <div className="fp-reveal">
            <PickerRow
              label="Your skills & strengths"
              summary={profile.skills.length ? profile.skills.slice().sort().join(", ") : "Pick your strengths"}
              chosen={profile.skills.length > 0}
              onClick={() => setSheet("skills")}
            />
          </div>

          <div className="fp-reveal">
            <PickerRow
              label="What's holding you back"
              summary={profile.constraints.length ? profile.constraints.slice().sort().join(", ") : "Pick your constraints"}
              chosen={profile.constraints.length > 0}
              onClick={() => setSheet("constraints")}
            />
          </div>

          <div className="fp-reveal rounded-2xl bg-white/5 p-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[15px] font-semibold text-white/85">Time you can give</span>
              <span className="text-[13px] font-semibold" style={{ color: "#A79BD0" }}>
                {profile.timePerDayMinutes} min/day
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={240}
              step={15}
              value={profile.timePerDayMinutes}
              onChange={(e) => setProfile((p) => ({ ...p, timePerDayMinutes: Number(e.target.value) }))}
              className="w-full accent-[#A585A0]"
            />
          </div>

          <button
            ref={saveBounce.ref}
            onClick={() => { saveBounce.onTap(); onSave(); }}
            disabled={saving}
            className="fp-reveal mt-1 flex h-[58px] w-full items-center justify-center rounded-[20px] text-[18px] font-semibold text-white shadow-lg disabled:opacity-50"
            style={{ background: saved ? GRADIENTS.success : GRADIENTS.primaryButton, boxShadow: "0 10px 26px rgba(126,112,180,0.4)" }}
          >
            {saved ? (
              <span className="flex items-center gap-1.5"><Check size={18} /> Saved</span>
            ) : saving ? "Saving…" : "Save Profile"}
          </button>
        </div>
      </main>

      <Sheet open={sheet === "goal"} onClose={() => setSheet(null)} title="Your #1 goal">
        <div className="flex flex-col gap-1.5">
          <RadioRow label="Skip for now" selected={!profile.goal} onClick={() => { setProfile((p) => ({ ...p, goal: "" })); setSheet(null); }} />
          {GOAL_OPTIONS.map((o) => (
            <RadioRow key={o} label={o} selected={profile.goal === o} onClick={() => { setProfile((p) => ({ ...p, goal: o })); setSheet(null); }} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "skills"} onClose={() => setSheet(null)} title="Your skills & strengths">
        <div className="flex flex-col gap-2">
          {SKILL_OPTIONS.map((o) => (
            <CheckRow key={o} label={o} on={profile.skills.includes(o)} onClick={() => toggle("skills", o)} />
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "constraints"} onClose={() => setSheet(null)} title="What's holding you back">
        <div className="flex flex-col gap-2">
          {CONSTRAINT_OPTIONS.map((o) => (
            <CheckRow key={o} label={o} on={profile.constraints.includes(o)} onClick={() => toggle("constraints", o)} />
          ))}
        </div>
      </Sheet>
    </AppShell>
  );
}

function Field({ label, value, placeholder, onChange }: { label: string; value: string; placeholder: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[15px] font-semibold text-white/85">{label}</label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="rounded-2xl bg-white/[0.06] px-3.5 py-3.5 text-[16px] font-medium text-white placeholder:text-white/30 focus:outline-none"
        style={{ border: "1px solid rgba(255,255,255,0.10)" }}
      />
    </div>
  );
}

function PickerRow({ label, summary, chosen, onClick }: { label: string; summary: string; chosen: boolean; onClick: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[15px] font-semibold text-white/85">{label}</span>
      <button
        onClick={onClick}
        className="flex items-center gap-2 rounded-2xl bg-white/[0.06] px-3.5 py-3.5 text-left"
        style={{ border: "1px solid rgba(255,255,255,0.10)" }}
      >
        <span className={`line-clamp-2 flex-1 text-[15px] ${chosen ? "font-semibold text-white" : "font-normal text-white/50"}`}>
          {summary}
        </span>
        <ChevronsUpDown size={14} className="shrink-0 text-white/45" />
      </button>
    </div>
  );
}

function RadioRow({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-left"
      style={{ background: selected ? "rgba(255,255,255,0.08)" : "transparent" }}
    >
      <span className={`text-[15px] ${selected ? "font-bold text-white" : "font-normal text-white/85"}`}>{label}</span>
      {selected && <Check size={16} style={{ color: "#A585A0" }} />}
    </button>
  );
}

function CheckRow({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-left"
      style={{ background: on ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.04)" }}
    >
      <span className={`text-[15px] ${on ? "font-bold text-white" : "font-normal text-white"}`}>{label}</span>
      {on ? <Check size={18} style={{ color: "#A585A0" }} /> : <Circle size={18} className="text-white/30" />}
    </button>
  );
}
