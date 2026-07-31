import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Eye, EyeOff, Hand, Lock, LockOpen, Clipboard } from "lucide-react";
import gsap from "gsap";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import {
  loadPrivacySettings, setRedactPrivateData, setLimitAnalytics, setAppLockAndShield, setClearClipboardOnExit,
} from "@/lib/privacySettings";

const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// Web port of PrivacyView.swift's 4 real toggles (not the earlier 3
// read-only info rows). Real effects where a browser equivalent exists:
// Redact hides your email/name in Profile & Account Settings, App Lock &
// Screen Shield re-requires your password when the tab regains focus after
// being hidden (via components/PrivacyGate.tsx), Clear Clipboard on Exit
// best-effort clears the clipboard when the tab is hidden.
export default function Privacy() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState(loadPrivacySettings());
  const [showConfirm, setShowConfirm] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  useEntranceStagger(mainRef, ".priv-reveal", []);

  const update = (patch: Partial<typeof settings>) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6">
        <button onClick={() => navigate("/app/profile")} className="priv-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={18} />
        </button>
        <span className="priv-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Data & controls</span>
        <h1 className="priv-reveal mb-6 text-[32px] font-semibold tracking-tight">
          <GradientText gradient="linear-gradient(90deg, #A79BD0, #A585A0)">Privacy</GradientText>
        </h1>

        <section className="priv-reveal mb-6">
          <p className="mb-2.5 px-1 text-[13px] font-semibold uppercase tracking-wide text-white/50">Privacy Controls</p>
          <div className="flex flex-col gap-2.5">
            <ToggleRow
              icon={settings.redactPrivateData ? <EyeOff size={18} /> : <Eye size={18} />}
              iconColor={settings.redactPrivateData ? "#FF9F6B" : "#fff"}
              colors={["#A79BD0", "#A585A0"]}
              title="Redact Private Data"
              subtitle="Hide your email and name in Profile and Account Settings"
              value={settings.redactPrivateData}
              onChange={(v) => { setRedactPrivateData(v); update({ redactPrivateData: v }); }}
            />
            <ToggleRow
              icon={<Hand size={18} />}
              iconColor={settings.limitAnalytics ? "#FF9F6B" : "#fff"}
              colors={["#7EE8FA", "#7E70B4"]}
              title="Limit Analytics"
              subtitle="Stop usage tracking and reduce personalization"
              value={settings.limitAnalytics}
              onChange={(v) => {
                if (settings.limitAnalytics) {
                  setLimitAnalytics(false);
                  update({ limitAnalytics: false });
                } else {
                  setShowConfirm(true);
                }
              }}
            />
            <ToggleRow
              icon={settings.appLockAndShield ? <Lock size={18} /> : <LockOpen size={18} />}
              iconColor={settings.appLockAndShield ? "#43E97B" : "#fff"}
              colors={["#43E97B", "#38F9D7"]}
              title="App Lock"
              subtitle="Require your password again when you return to this tab"
              value={settings.appLockAndShield}
              onChange={(v) => { setAppLockAndShield(v); update({ appLockAndShield: v }); }}
            />
            <ToggleRow
              icon={<Clipboard size={18} />}
              iconColor={settings.clearClipboardOnExit ? "#FF9F6B" : "#fff"}
              colors={["#C0B0DE", "#A585A0"]}
              title="Clear Clipboard on Exit"
              subtitle="Best-effort clear of copied text when you leave the tab"
              value={settings.clearClipboardOnExit}
              onChange={(v) => { setClearClipboardOnExit(v); update({ clearClipboardOnExit: v }); }}
            />
          </div>
        </section>

        <section className="priv-reveal rounded-2xl bg-white/[0.04] p-4" style={{ border: "1px solid rgba(255,255,255,0.06)" }}>
          <StatusLine active={settings.redactPrivateData} onText="Private fields are redacted." offText="Private fields are visible." />
          <StatusLine active={settings.limitAnalytics} onText="Analytics disabled. Personalization reduced." offText="Analytics enabled. Personalization active." />
          <StatusLine active={settings.appLockAndShield} onText="App Lock enabled." offText="App Lock is off." />
          <StatusLine active={settings.clearClipboardOnExit} onText="Clipboard clears on exit." offText="Clipboard remains unchanged." last />
        </section>
      </main>

      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={{ background: "rgba(0,0,0,0.5)" }} onClick={() => setShowConfirm(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-t-[28px] p-6 sm:rounded-[28px]" style={{ background: "#0B0B14", border: "1px solid rgba(255,255,255,0.10)" }}>
            <p className="mb-2 text-[18px] font-semibold text-white">Limit Analytics?</p>
            <p className="mb-5 text-[14px] text-white/70">This turns off usage tracking and reduces personalization.</p>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => { setLimitAnalytics(true); update({ limitAnalytics: true }); setShowConfirm(false); }}
                className="h-[48px] rounded-full text-[15px] font-semibold text-white"
                style={{ background: "rgba(220,38,38,0.85)" }}
              >
                Limit Analytics
              </button>
              <button onClick={() => setShowConfirm(false)} className="h-[48px] rounded-full text-[15px] font-semibold text-white/70">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

function ToggleRow({
  icon, iconColor, colors, title, subtitle, value, onChange,
}: {
  icon: React.ReactNode; iconColor: string; colors: [string, string]; title: string; subtitle: string; value: boolean; onChange: (v: boolean) => void;
}) {
  const knobRef = useRef<HTMLDivElement>(null);
  const bounce = usePressBounce<HTMLButtonElement>();

  // GSAP spring for the knob instead of a flat CSS transition — snaps past
  // its resting position slightly before settling, so flipping a switch
  // feels like a real mechanical toggle.
  useEffect(() => {
    if (!knobRef.current) return;
    if (prefersReducedMotion()) {
      gsap.set(knobRef.current, { x: value ? 20 : 0 });
      return;
    }
    gsap.to(knobRef.current, { x: value ? 20 : 0, duration: 0.45, ease: "elastic.out(1, 0.65)" });
  }, [value]);

  return (
    <button
      ref={bounce.ref}
      onClick={() => { bounce.onTap(); onChange(!value); }}
      className="priv-reveal flex items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left"
      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-2xl" style={{ background: `linear-gradient(135deg, ${colors[0]}, ${colors[1]})`, color: iconColor }}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold text-white">{title}</p>
        <p className="text-[12px] font-medium text-white/60">{subtitle}</p>
      </div>
      <div className="flex h-[30px] w-[52px] shrink-0 items-center rounded-full p-1" style={{ background: "rgba(255,255,255,0.14)" }}>
        <div ref={knobRef} className="h-[22px] w-[22px] rounded-full" style={{ background: value ? "rgba(67,233,123,0.85)" : "rgba(255,255,255,0.45)" }} />
      </div>
    </button>
  );
}

function StatusLine({ active, onText, offText, last }: { active: boolean; onText: string; offText: string; last?: boolean }) {
  return (
    <p className={`text-[12px] font-medium ${active ? "text-[#FF9F6B]" : "text-white/50"} ${last ? "" : "mb-1.5"}`}>
      {active ? onText : offText}
    </p>
  );
}
