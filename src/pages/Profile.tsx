import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCircle2, Mail, Lock, ChevronRight, UserCheck, Settings, ShieldCheck, LifeBuoy, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { fetchFounderProfile } from "@/lib/founderProfile";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS } from "@/lib/theme";
import { loadPrivacySettings } from "@/lib/privacySettings";

// Web port of ProfileView.swift: gradient "Romiia" header, avatar + name +
// email + "Encrypted" line, then the same 5 menu tiles in the same order.
export default function Profile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const redact = loadPrivacySettings().redactPrivateData;

  const mainRef = useRef<HTMLElement>(null);
  useEntranceStagger(mainRef, ".profile-reveal", [name]);

  useEffect(() => {
    if (!user) return;
    fetchFounderProfile(user.id).then((p) => setName(p?.name || ""));
  }, [user]);

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6 text-center">
        <h1 className="profile-reveal mb-5 text-[28px] font-semibold tracking-wide">
          <GradientText gradient={GRADIENTS.titleAlt}>Romiia</GradientText>
        </h1>

        <div className="profile-reveal mb-7 flex flex-col items-center gap-2">
          <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full bg-white/10" style={{ border: "1px solid rgba(255,255,255,0.12)" }}>
            <UserCircle2 size={54} className="text-white/85" />
          </div>
          <p className="text-[19px] font-semibold text-white">{redact ? "Hidden" : name || "Romiia User"}</p>
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-white/55">
            {user?.email && !redact && (
              <>
                <Mail size={9} />
                <span>{user.email}</span>
                <span>·</span>
              </>
            )}
            <Lock size={9} />
            <span>Encrypted</span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 text-left">
          <MenuTile
            title="Founder Profile"
            subtitle="Tailor every idea to you"
            icon={<UserCheck size={18} />}
            gradient={GRADIENTS.titleAlt}
            onClick={() => navigate("/app/founder-profile")}
          />
          <MenuTile
            title="Account Settings"
            subtitle="Security, data export, sign out"
            icon={<Settings size={18} />}
            gradient={GRADIENTS.titleAlt}
            onClick={() => navigate("/app/account")}
          />
          <MenuTile
            title="Privacy"
            subtitle="App lock, analytics, clipboard"
            icon={<ShieldCheck size={18} />}
            gradient="linear-gradient(90deg, #7EE8FA, #7E70B4)"
            onClick={() => navigate("/app/privacy")}
          />
          <MenuTile
            title="Support"
            subtitle="FAQs and getting started"
            icon={<LifeBuoy size={18} />}
            gradient={GRADIENTS.success}
            onClick={() => navigate("/app/support")}
          />
          <MenuTile
            title="About Romiia"
            subtitle="Our mission, version, and more"
            icon={<Sparkles size={18} />}
            gradient="linear-gradient(90deg, #C0B0DE, #A585A0)"
            onClick={() => navigate("/app/about")}
          />
        </div>
      </main>
    </AppShell>
  );
}

function MenuTile({
  title, subtitle, icon, gradient, onClick,
}: {
  title: string; subtitle: string; icon: React.ReactNode; gradient: string; onClick: () => void;
}) {
  const bounce = usePressBounce<HTMLButtonElement>();
  return (
    <button
      ref={bounce.ref}
      onClick={() => { bounce.onTap(); onClick(); }}
      className="profile-reveal flex items-center gap-3 rounded-2xl px-4 py-3.5"
      style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: gradient }}>
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold text-white">{title}</p>
        <p className="truncate text-[12px] font-medium text-white/55">{subtitle}</p>
      </div>
      <ChevronRight size={14} className="shrink-0 text-white/35" />
    </button>
  );
}
