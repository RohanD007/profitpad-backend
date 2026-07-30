import { useState } from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

// Shown only when a session was restored on reload but this browser has no
// cached DEK for the account (new browser/device, or IndexedDB was cleared —
// see lib/keyStore.ts). Re-enter the password once to re-derive the same
// key; every ordinary reload after that is silent thanks to the cache.
export function EncryptionUnlockGate() {
  const { needsUnlock, unlockWithPassword } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!needsUnlock) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setError(null);
    try {
      await unlockWithPassword(password);
      setPassword("");
    } catch {
      setError("That password didn't work.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-6"
      style={{ background: "rgba(6,1,13,0.94)", backdropFilter: "blur(24px)" }}
    >
      <form onSubmit={submit} className="flex w-full max-w-xs flex-col items-center gap-4 text-center">
        <KeyRound size={40} style={{ color: "#A585A0" }} />
        <p className="text-[20px] font-semibold text-white">Unlock your ideas</p>
        <p className="text-[13px] text-white/60">
          Enter your password to decrypt your saved ideas on this device.
        </p>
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
