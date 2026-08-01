import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Globe, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS, BRAND } from "@/lib/theme";
import { connectHatchable, disconnectHatchable, hatchableStatus } from "@/lib/hatchable";

export default function AccountSettings() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);
  const signOutBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".acct-reveal", []);

  const [hatchToken, setHatchToken] = useState("");
  const [hatchConnected, setHatchConnected] = useState(false);
  const [hatchUrl, setHatchUrl] = useState<string | null>(null);
  const [hatchBusy, setHatchBusy] = useState(false);
  const [hatchNote, setHatchNote] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    hatchableStatus(user.id).then((s) => { setHatchConnected(s.connected); setHatchUrl(s.url); });
  }, [user]);

  const onConnectHatchable = async () => {
    if (!user) return;
    setHatchBusy(true);
    setHatchNote(null);
    try {
      await connectHatchable(user.id, hatchToken);
      setHatchConnected(true);
      setHatchToken("");
      setHatchNote("Connected. Deploy any idea from its page to get a free hatchable.site URL.");
    } catch (err) {
      setHatchNote(err instanceof Error ? err.message : "Couldn't save that token.");
    } finally {
      setHatchBusy(false);
    }
  };

  const onDisconnectHatchable = async () => {
    if (!user) return;
    setHatchBusy(true);
    try {
      await disconnectHatchable(user.id);
      setHatchConnected(false);
      setHatchUrl(null);
      setHatchNote("Disconnected.");
    } finally {
      setHatchBusy(false);
    }
  };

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
        <span className="acct-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Security</span>
        <h1 className="acct-reveal mb-6 text-[30px] font-semibold tracking-tight">
          <GradientText gradient={GRADIENTS.titleAlt}>Account Settings</GradientText>
        </h1>

        <div className="flex flex-col gap-3">
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <p className="text-[12px] font-semibold text-white/50">Signed in as</p>
            <p className="text-[15px] font-medium text-white">{user?.email}</p>
          </div>
          <div className="acct-reveal relative overflow-hidden rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full opacity-[0.15]" style={{ background: "#43E97B", filter: "blur(36px)" }} />
            <p className="relative text-[13px] font-medium leading-relaxed text-white/70">
              Your ideas are end-to-end encrypted with a key derived from your password — the same encryption the iOS app uses, so nobody but you can read them, including Romiia.
            </p>
          </div>

          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="mb-2.5 flex items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #7EE8FA, #7E70B4)" }}>
                <Globe size={14} />
              </div>
              <p className="text-[14px] font-semibold text-white">Free domain (Hatchable)</p>
            </div>
            <p className="mb-3 text-[12.5px] font-medium leading-relaxed text-white/55">
              Connect your own free Hatchable account to deploy any generated idea to a real hatchable.site URL, right from its idea page. Your token is stored on your account only — nobody else can see it.
            </p>

            {hatchConnected ? (
              <div className="flex flex-col gap-2">
                <p className="text-[12.5px] font-semibold" style={{ color: BRAND.green }}>Connected</p>
                {hatchUrl && (
                  <a href={hatchUrl} target="_blank" rel="noreferrer" className="truncate text-[12.5px] font-medium text-white/70 underline">
                    {hatchUrl}
                  </a>
                )}
                <button
                  onClick={onDisconnectHatchable}
                  disabled={hatchBusy}
                  className="mt-1 self-start rounded-full bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white/80 disabled:opacity-50"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <input
                  type="password"
                  value={hatchToken}
                  onChange={(e) => setHatchToken(e.target.value)}
                  placeholder="Paste your Hatchable API token"
                  className="w-full rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-[13px] text-white placeholder:text-white/35"
                  style={{ border: "1px solid rgba(255,255,255,0.12)" }}
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={onConnectHatchable}
                    disabled={hatchBusy || !hatchToken.trim()}
                    className="rounded-full px-4 py-2 text-[12.5px] font-semibold text-white disabled:opacity-40"
                    style={{ background: GRADIENTS.primaryButton }}
                  >
                    {hatchBusy ? "Connecting…" : "Connect"}
                  </button>
                  <a
                    href="https://hatchable.com/console/settings/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[12px] font-medium text-white/50 underline"
                  >
                    Get a free token
                  </a>
                </div>
              </div>
            )}
            {hatchNote && <p className="mt-2.5 text-[12px] font-medium text-white/60">{hatchNote}</p>}
          </div>

          <button
            ref={signOutBounce.ref}
            onClick={() => { signOutBounce.onTap(); onSignOut(); }}
            className="acct-reveal mt-2 flex h-[54px] items-center justify-center gap-2 rounded-full bg-white/10 text-[15px] font-semibold text-white"
            style={{ border: "1px solid rgba(255,255,255,0.10)" }}
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </main>
    </AppShell>
  );
}
