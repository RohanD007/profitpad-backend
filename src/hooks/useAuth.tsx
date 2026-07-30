import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabaseClient";
import { deriveKEK, newWrappedDEK, unwrapDEK, wrapDEK } from "@/lib/encryption";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  /** The account's decrypted Data Encryption Key for this browser session —
   *  null until unlocked (right after sign in / sign up with the password). */
  dek: CryptoKey | null;
  loading: boolean;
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
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (!newSession) setDek(null);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) throw error;
    if (!data.session || !data.user) {
      throw new Error("Check your email to confirm your account, then sign in.");
    }
    setSession(data.session);
    setUser(data.user);
    setDek(await unlockEncryption(data.user.id, password));
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    setSession(data.session);
    setUser(data.user);
    setDek(await unlockEncryption(data.user.id, password));
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setDek(null);
  };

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
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, session, dek, loading, signUp, signIn, signOut, sendResetCode, verifyResetCode, completePasswordReset }}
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
