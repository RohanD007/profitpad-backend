import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UserCircle2, Mail, Lock, ChevronRight, UserCheck, Settings, ShieldCheck, LifeBuoy, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { fetchFounderProfile } from "@/lib/founderProfile";
import { AppShell } from "@/components/AppShell";
import { useEntranceStagger, usePressBounce } from "@/components/Brand";
import { BRAND, GRADIENTS } from "@/lib/theme";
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
        <div
          className="profile-reveal relative mb-7 overflow-hidden rounded-[32px] pb-7 pt-6"
          style={{ background: "linear-gradient(135deg, rgba(167,155,208,0.12), rgba(165,133,160,0.05))", border: "1px solid rgba(255,255,255,0.10)" }}
        >
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full opacity-[0.20]" style={{ background: BRAND.lavender, filter: "blur(70px)" }} />
          <div className="pointer-events-none absolute -bottom-14 -left-10 h-40 w-40 rounded-full opacity-[0.14]" style={{ background: BRAND.mauve, filter: "blur(60px)" }} />

          <div className="relative flex items-center justify-center gap-2.5">
            <img src="/assets/romiia-logo.png" alt="" className="h-9 w-9 rounded-[11px] object-cover" style={{ border: "1px solid rgba(255,255,255,0.16)", boxShadow: "0 6px 18px rgba(126,112,180,0.4)" }} />
            <span
              className="text-[24px] font-extrabold leading-none tracking-tight"
              style={{ backgroundImage: "linear-gradient(90deg, #A585A0, #A79BD0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
            >
              Romiia
            </span>
          </div>

          <div className="relative mt-6 flex flex-col items-center gap-2.5">
            <div className="relative">
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-[118px] w-[118px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60" style={{ background: "radial-gradient(circle, rgba(167,155,208,0.55), rgba(126,112,180,0) 70%)", filter: "blur(16px)" }} />
              <div className="relative flex h-[92px] w-[92px] items-center justify-center rounded-full bg-white/10" style={{ border: "1px solid rgba(255,255,255,0.16)" }}>
                <UserCircle2 size={64} className="text-white/85" />
              </div>
            </div>
            <p className="text-[21px] font-semibold text-white">{redact ? "Hidden" : name || "Romiia User"}</p>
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
      className="profile-reveal flex items-center gap-3.5 rounded-2xl px-4 py-3.5 transition-colors hover:bg-white/[0.06]"
      style={{ background: "rgba(255,255,255,0.045)", border: "1px solid rgba(255,255,255,0.08)" }}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[15px] text-white" style={{ background: gradient }}>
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
