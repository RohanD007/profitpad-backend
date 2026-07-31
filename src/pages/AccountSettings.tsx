import { useRef } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS } from "@/lib/theme";

export default function AccountSettings() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const signOutBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".acct-reveal", []);

  const onSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pt-6">
        <button onClick={() => navigate("/app/profile")} className="acct-reveal mb-5 flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={18} />
        </button>
        <h1 className="acct-reveal mb-6 text-[28px] font-semibold">
          <GradientText gradient={GRADIENTS.titleAlt}>Account Settings</GradientText>
        </h1>

        <div className="flex flex-col gap-3">
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <p className="text-[12px] font-semibold text-white/50">Signed in as</p>
            <p className="text-[15px] font-medium text-white">{user?.email}</p>
          </div>
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <p className="text-[13px] font-medium text-white/70">
              Your ideas are end-to-end encrypted with a key derived from your password — the same encryption the iOS app uses, so nobody but you can read them, including Romiia.
            </p>
          </div>
          <button
            ref={signOutBounce.ref}
            onClick={() => { signOutBounce.onTap(); onSignOut(); }}
            className="acct-reveal mt-2 flex h-[52px] items-center justify-center gap-2 rounded-full bg-white/10 text-[15px] font-semibold text-white"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </main>
    </AppShell>
  );
}
