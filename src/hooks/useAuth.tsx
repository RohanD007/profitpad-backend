import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { deriveKEK, newWrappedDEK, unwrapDEK, wrapDEK } from "@/lib/encryption";
import { clearKey, loadKey, storeKey } from "@/lib/keyStore";
import { setSyncUserId } from "@/lib/syncContext";
import { pullCommitted } from "@/lib/commit";
import { pullJourney } from "@/lib/buildJourney";

/** Pulls cross-device state (committed idea, build journey progress) down
 *  into this browser's local cache and points the sync modules at this
 *  account for future writes. Errors are non-fatal — worst case, this
 *  browser just keeps whatever it already had locally. */
async function syncFromAccount(userId: string): Promise<void> {
  setSyncUserId(userId);
  await Promise.all([pullCommitted(userId), pullJourney(userId)]);
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  /** The account's decrypted Data Encryption Key for this browser session —
   *  restored automatically from IndexedDB (see lib/keyStore.ts) on reload;
   *  null only right after a session restore on a browser that has never
   *  unlocked this account before. */
  dek: CryptoKey | null;
  loading: boolean;
  /** True once the session is restored but the DEK couldn't be restored from
   *  this browser's local key cache — the UI should prompt for the password
   *  again (see components/EncryptionUnlockGate.tsx) rather than let features
   *  that need `dek` silently no-op. */
  needsUnlock: boolean;
  /** Re-derives and unlocks the DEK from the password, without a full
   *  sign-in round trip — used by EncryptionUnlockGate. */
  unlockWithPassword: (password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Forgot-password flow — mirrors AuthManager.sendEmailCode/verifyEmailCode:
   *  an in-app OTP instead of an email link, so the user never leaves the tab. */
  sendResetCode: (email: string) => Promise<void>;
  verifyResetCode: (email: string, code: string) => Promise<void>;
  /** Sets the new password and re-wraps (or, if the old key isn't in memory —
   *  the common case after a recovery code — starts a fresh) encryption key,
   *  matching AuthManager.completePasswordReset/rewrapEncryptionKey exactly. */
  completePasswordReset: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface UserKeyRow {
  user_id: string;
  wrapped_key: string;
}

/** Mirrors AuthManager.unlockEncryption(password:) — fetch-or-create the
 *  account's wrapped DEK, then unwrap it into an in-memory key for this tab. */
async function unlockEncryption(userId: string, password: string): Promise<CryptoKey> {
  const kek = await deriveKEK(password, userId);

  const { data } = await supabase
    .from("user_keys")
    .select("user_id, wrapped_key")
    .eq("user_id", userId)
    .maybeSingle<UserKeyRow>();

  if (data?.wrapped_key) {
    return unwrapDEK(data.wrapped_key, kek);
  }

  const { dek, wrapped } = await newWrappedDEK(kek);
  await supabase.from("user_keys").upsert({ user_id: userId, wrapped_key: wrapped });
  return dek;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      // Session survives a reload (Supabase persists it to localStorage) but
      // the DEK never did — restore it from this browser's IndexedDB cache so
      // "Save this idea" / History / everything else that needs `dek` doesn't
      // silently no-op after every refresh. See lib/keyStore.ts.
      if (data.session?.user) {
        const cached = await loadKey(data.session.user.id);
        if (!cancelled && cached) setDek(cached);
        await syncFromAccount(data.session.user.id).catch(() => {});
      }
      if (!cancelled) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (!newSession) setDek(null);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error("Check your email to confirm your account, then sign in.");
    }
    setSession(data.session);
    setUser(data.user);
    const key = await unlockEncryption(data.user.id, password);
    setDek(key);
    await storeKey(data.user.id, key);
    await syncFromAccount(data.user.id).catch(() => {});
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session);
    setUser(data.user);
    const key = await unlockEncryption(data.user.id, password);
    setDek(key);
    await storeKey(data.user.id, key);
    // Pull the committed idea + build journey progress from the account
    // BEFORE this resolves, so by the time the caller navigates to Home it
    // already reflects any progress made on another device — no flash of an
    // empty "pick one to build" state that then pops in.
    await syncFromAccount(data.user.id).catch(() => {});
  };

  const signOut = async () => {
    if (user) await clearKey(user.id);
    await supabase.auth.signOut();
    setDek(null);
    setSyncUserId(null);
  };

  /** Re-derives the DEK from the password without a full sign-in — used when
   *  the session came back on reload but this browser has no cached key
   *  (new browser/device, or the cache was cleared). See needsUnlock below. */
  const unlockWithPassword = async (password: string) => {
    if (!user) throw new Error("Not signed in.");
    const key = await unlockEncryption(user.id, password);
    setDek(key);
    await storeKey(user.id, key);
  };

  const needsUnlock = !loading && !!user && !dek;

  const sendResetCode = async (email: string) => {
    const clean = email.trim();
    if (!clean || !clean.includes("@")) throw new Error("Enter a valid email first.");
    // shouldCreateUser: false → only sends to accounts that already exist.
    const { error } = await supabase.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: false } });
    if (error) throw error;
  };

  const verifyResetCode = async (email: string, code: string) => {
    const clean = code.trim();
    if (!clean) throw new Error("Enter the code from your email.");
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: clean, type: "email" });
    if (error) throw error;
    setSession(data.session);
    setUser(data.user);
  };

  const completePasswordReset = async (newPassword: string) => {
    const clean = newPassword.trim();
    if (clean.length < 6) throw new Error("Password must be at least 6 characters.");
    if (!user) throw new Error("Not signed in.");
    const { error } = await supabase.auth.updateUser({ password: clean });
    if (error) throw error;

    const kek = await deriveKEK(clean, user.id);
    if (dek) {
      // Old key is in memory (rare in the recovery flow, common for a
      // logged-in "change password") — re-wrap it instead of losing history.
      const wrapped = await wrapDEK(dek, kek);
      await supabase.from("user_keys").upsert({ user_id: user.id, wrapped_key: wrapped });
    } else {
      // Old key isn't recoverable without the old password — by design, same
      // as iOS. Start a fresh key; older ideas encrypted under the previous
      // key become unreadable, matching AuthManager.rewrapEncryptionKey.
      const { dek: freshDek, wrapped } = await newWrappedDEK(kek);
      await supabase.from("user_keys").upsert({ user_id: user.id, wrapped_key: wrapped });
      setDek(freshDek);
      await storeKey(user.id, freshDek);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        dek,
        loading,
        needsUnlock,
        unlockWithPassword,
        signUp,
        signIn,
        signOut,
        sendResetCode,
        verifyResetCode,
        completePasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
