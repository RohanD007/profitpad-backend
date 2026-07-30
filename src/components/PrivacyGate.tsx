import { useEffect, useState } from "react";
import { LockKeyhole } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { isLocked, unlock } from "@/lib/privacySettings";
import { supabase } from "@/lib/supabaseClient";

// Web port of PrivacyGate (PrivacyView.swift): when App Lock & Screen Shield
// is on and the tab regains focus after being hidden, cover the app and
// require the account password again — the closest browser equivalent of
// iOS's Face ID re-auth on app-switch return.
export function PrivacyGate() {
  const { user } = useAuth();
  const [locked, setLocked] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const check = () => setLocked(isLocked());
    check();
    document.addEventListener("visibilitychange", check);
    const interval = setInterval(check, 1000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      clearInterval(interval);
    };
  }, []);

  if (!locked || !user?.email) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setError(null);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: user.email!, password });
      if (err) throw err;
      unlock();
      setLocked(false);
      setPassword("");
    } catch {
      setError("That password didn't work.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-6" style={{ background: "rgba(6,1,13,0.94)", backdropFilter: "blur(24px)" }}>
      <form onSubmit={submit} className="flex w-full max-w-xs flex-col items-center gap-4 text-center">
        <LockKeyhole size={40} style={{ color: "#A585A0" }} />
        <p className="text-[20px] font-semibold text-white">Romiia is locked</p>
        <input
          type="password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          className="h-[52px] w-full rounded-2xl px-4 text-center text-white placeholder:text-white/40 focus:outline-none"
          style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.14)" }}
        />
        {error && <p className="text-[13px] font-semibold text-red-400">{error}</p>}
        <button
          type="submit"
          disabled={checking || !password}
          className="flex h-[52px] w-full items-center justify-center rounded-full text-[16px] font-semibold text-white disabled:opacity-50"
          style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)" }}
        >
          {checking ? "Unlocking…" : "Unlock"}
        </button>
      </form>
    </div>
  );
}
