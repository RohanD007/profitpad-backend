import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Mail, Lock, ShieldCheck, Eye, EyeOff, Lock as LockIcon, X, Hash, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { LiveBackground } from "@/components/LiveBackground";
import { useEntranceStagger, usePressBounce } from "@/components/Brand";

// Web port of LoginView.swift — the app's real, single auth screen (a
// Sign In / Create Account segmented toggle, not two separate screens). Kept
// as two routes (/signin, /signup) for the website's own navigation, but both
// render this exact component with a different initial mode, and switching
// mode inside it just flips state — matching the app's actual behavior.
export default function AuthScreen({ initialMode }: { initialMode: "signIn" | "signUp" }) {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signIn" | "signUp">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);

  // Note: the wordmark below is a gradient background-clip:text element —
  // SplitText's per-word spans don't inherit a parent's background-clip
  // gradient (they'd just render invisible), so it gets a plain fade+rise
  // as part of the .auth-reveal group instead of useHeadlineReveal.
  const containerRef = useRef<HTMLDivElement>(null);
  const submitBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(containerRef, ".auth-reveal", []);

  const isSignUp = mode === "signUp";
  const emailTrim = email.trim();
  const passwordTrim = password.trim();
  const canSubmit =
    emailTrim.length > 0 &&
    emailTrim.includes("@") &&
    passwordTrim.length >= 6 &&
    (!isSignUp || passwordTrim === confirmPassword.trim());

  const clearMessages = () => setErrorMessage(null);

  const friendly = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : "Something went wrong.";
    const l = msg.toLowerCase();
    if (l.includes("invalid login")) return "Email or password is incorrect.";
    if (l.includes("already registered")) return "That email already has an account — try signing in.";
    return msg;
  };

  const submit = async () => {
    if (!canSubmit || isLoading) return;
    clearMessages();
    setIsLoading(true);
    try {
      if (isSignUp) {
        await signUp(emailTrim, passwordTrim);
      } else {
        await signIn(emailTrim, passwordTrim);
      }
      navigate("/app");
    } catch (err) {
      setErrorMessage(friendly(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen">
      <LiveBackground />
      <div ref={containerRef} className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-7 px-6 py-12">
        {/* brandHeader */}
        <div className="auth-reveal flex flex-col items-center gap-4">
          <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/55" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
            <Sparkles size={11} style={{ color: "#A79BD0" }} />
            Your AI cofounder
          </div>

          <div className="relative">
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 h-[130px] w-[130px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
              style={{ background: "radial-gradient(circle, rgba(167,155,208,0.55), rgba(126,112,180,0) 70%)", filter: "blur(18px)" }}
            />
            <img
              src="/assets/romiia-logo.png"
              alt="Romiia"
              className="relative h-[88px] w-[88px] rounded-[24px] object-cover"
              style={{ border: "1px solid rgba(255,255,255,0.14)", boxShadow: "0 14px 34px rgba(126,112,180,0.45)" }}
            />
          </div>

          <h1
            className="text-[50px] font-semibold leading-none tracking-tight"
            style={{
              backgroundImage: "linear-gradient(90deg, #A585A0, #A79BD0)",
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              color: "transparent",
            }}
          >
            Romiia
          </h1>
          <p className="text-center text-[15px] font-medium text-white/70">
            {isSignUp ? "Create your account to start building." : "Welcome back. Sign in to continue."}
          </p>
        </div>

        {/* glassCard */}
        <div
          className="auth-reveal relative w-full overflow-hidden rounded-[32px] p-6"
          style={{
            background: "rgba(255,255,255,0.055)",
            backdropFilter: "blur(22px)",
            border: "1px solid rgba(255,255,255,0.13)",
            boxShadow: "0 28px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.09)",
          }}
        >
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-44 w-72 -translate-x-1/2 rounded-full opacity-[0.16]"
            style={{ background: "#7E70B4", filter: "blur(70px)" }}
          />

          <div className="relative flex flex-col gap-4">
            {/* modeSwitcher — sliding pill indicator */}
            <div className="relative flex rounded-full p-1" style={{ background: "rgba(255,255,255,0.07)" }}>
              <div
                className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full transition-transform duration-300 ease-out"
                style={{
                  background: "linear-gradient(90deg, #A585A0, #A79BD0)",
                  boxShadow: "0 6px 16px rgba(126,112,180,0.4)",
                  transform: isSignUp ? "translateX(calc(100% + 4px))" : "translateX(0)",
                }}
              />
              <button
                onClick={() => { setMode("signIn"); clearMessages(); }}
                className="relative z-10 flex-1 rounded-full py-2.5 text-[14px] font-semibold transition-colors"
                style={{ color: !isSignUp ? "#fff" : "rgba(255,255,255,0.55)" }}
              >
                Sign In
              </button>
              <button
                onClick={() => { setMode("signUp"); clearMessages(); }}
                className="relative z-10 flex-1 rounded-full py-2.5 text-[14px] font-semibold transition-colors"
                style={{ color: isSignUp ? "#fff" : "rgba(255,255,255,0.55)" }}
              >
                Create Account
              </button>
            </div>

            {/* Email field */}
            <div className="flex items-center gap-3 rounded-2xl py-2 pl-2 pr-4" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white" style={{ background: "linear-gradient(135deg, #A79BD0, #A585A0)" }}>
                <Mail size={16} />
              </div>
              <input
                type="email"
                autoComplete="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full bg-transparent text-[15px] text-white placeholder:text-white/40 focus:outline-none"
              />
            </div>

            {/* Password field */}
            <div className="flex items-center gap-3 rounded-2xl py-2 pl-2 pr-4" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white" style={{ background: "linear-gradient(135deg, #7EE8FA, #7E70B4)" }}>
                <Lock size={16} />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isSignUp && submit()}
                className="h-11 w-full bg-transparent text-[15px] text-white placeholder:text-white/40 focus:outline-none"
              />
              <button type="button" onClick={() => setShowPassword((s) => !s)} className="shrink-0 text-white/50">
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {isSignUp && (
              <div className="flex items-center gap-3 rounded-2xl py-2 pl-2 pr-4" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)" }}>
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] text-white" style={{ background: "linear-gradient(135deg, #43E97B, #38F9D7)" }}>
                  <ShieldCheck size={16} />
                </div>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && submit()}
                  className="h-11 w-full bg-transparent text-[15px] text-white placeholder:text-white/40 focus:outline-none"
                />
              </div>
            )}

            {!isSignUp && (
              <div className="flex justify-end">
                <button onClick={() => setShowForgot(true)} className="text-[13px] font-semibold text-white/70">
                  Forgot password?
                </button>
              </div>
            )}

            {errorMessage && (
              <p className="rounded-2xl px-3 py-3 text-[14px] font-semibold" style={{ background: "rgba(220,38,38,0.12)", color: "rgba(248,113,113,0.95)" }}>
                {errorMessage}
              </p>
            )}

            {/* primaryButton */}
            <button
              ref={submitBounce.ref}
              onClick={() => { submitBounce.onTap(); submit(); }}
              disabled={isLoading || !canSubmit}
              className="flex h-[60px] items-center justify-center rounded-[20px] text-[18px] font-semibold text-white disabled:opacity-45"
              style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)", boxShadow: canSubmit ? "0 10px 26px rgba(126,112,180,0.5)" : undefined }}
            >
              {isLoading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : isSignUp ? (
                "Create Account"
              ) : (
                "Sign In"
              )}
            </button>

            {/* secondaryToggle */}
            <div className="flex items-center justify-center gap-1.5 text-[14px]">
              <span className="text-white/60">{isSignUp ? "Already have an account?" : "New here?"}</span>
              <button
                onClick={() => { setMode(isSignUp ? "signIn" : "signUp"); clearMessages(); }}
                className="font-semibold text-white"
              >
                {isSignUp ? "Sign in" : "Create one"}
              </button>
            </div>
          </div>
        </div>

        {/* legalFootnote */}
        <div className="auth-reveal flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white/70" style={{ background: "rgba(255,255,255,0.08)" }}>
            <Lock size={11} />
            End-to-end encrypted
          </div>
          <p className="max-w-xs text-center text-[12px] text-white/45">
            Your ideas sync across your devices — only you can read them.
          </p>
        </div>
      </div>

      <AnimatePresence>
        {showForgot && <ForgotPasswordSheet initialEmail={email} onClose={() => setShowForgot(false)} />}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// ForgotPasswordSheet — web port of LoginView.swift's ForgotPasswordSheet.
// Real in-app OTP flow (email code, not an email link) so the user never has
// to leave the tab, same as AuthManager.sendEmailCode/verifyEmailCode.
// ---------------------------------------------------------------------------

function ForgotPasswordSheet({ initialEmail, onClose }: { initialEmail: string; onClose: () => void }) {
  const { sendResetCode, verifyResetCode, completePasswordReset } = useAuth();
  const [step, setStep] = useState<"email" | "code" | "newPassword" | "done">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canSend = email.trim().includes("@") && !isLoading;
  const canVerify = code.trim().length >= 4 && !isLoading;
  const canSave = newPassword.trim().length >= 6 && !isLoading;

  const sendCode = async () => {
    if (!canSend) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await sendResetCode(email);
      setStep("code");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Couldn't send the code.");
    } finally {
      setIsLoading(false);
    }
  };

  const verify = async () => {
    if (!canVerify) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await verifyResetCode(email, code);
      setStep("newPassword");
    } catch {
      setErrorMessage("That code didn't work. Check it and try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const save = async () => {
    if (!canSave) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await completePasswordReset(newPassword);
      setStep("done");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Couldn't set your new password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onClose}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm overflow-hidden rounded-t-[28px] p-6 sm:rounded-[28px]"
        style={{ background: "rgba(255,255,255,0.06)", backdropFilter: "blur(24px)", border: "1px solid rgba(255,255,255,0.14)", boxShadow: "0 30px 80px rgba(0,0,0,0.55)" }}
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 24, scale: 0.97 }}
        transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      >
        <div
          className="pointer-events-none absolute -top-20 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full opacity-25"
          style={{ background: "#A79BD0", filter: "blur(60px)" }}
        />
        <div className="relative mb-4 flex items-center justify-between">
          <div className="h-1 w-10 rounded-full bg-white/25 sm:hidden" />
          <span className="hidden text-[13px] font-semibold text-white/40 sm:inline">Reset password</span>
          <button onClick={onClose} className="ml-auto text-white/50"><X size={18} /></button>
        </div>

        {step === "email" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <LockIcon size={32} style={{ color: "#A79BD0" }} />
            <h2 className="text-[22px] font-semibold text-white">Reset password</h2>
            <p className="text-[14px] text-white/70">
              Enter your account email. We'll send a 6-digit code so you can reset your password right here.
            </p>
            <div className="flex h-[54px] w-full items-center gap-3 rounded-2xl px-4" style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <Mail size={16} className="text-white/55" />
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full bg-transparent text-white placeholder:text-white/40 focus:outline-none" />
            </div>
            {errorMessage && <p className="w-full text-left text-[13px] font-semibold text-red-400">{errorMessage}</p>}
            <button
              onClick={sendCode}
              disabled={!canSend}
              className="flex h-[54px] w-full items-center justify-center rounded-2xl text-[17px] font-semibold text-white disabled:opacity-45"
              style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)" }}
            >
              {isLoading ? "…" : "Send code"}
            </button>
          </div>
        )}

        {step === "code" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <Mail size={32} style={{ color: "#A79BD0" }} />
            <h2 className="text-[22px] font-semibold text-white">Enter the code</h2>
            <p className="text-[14px] text-white/70">We sent a 6-digit code to {email.trim()}. Enter it below.</p>
            <div className="flex h-[54px] w-full items-center gap-3 rounded-2xl px-4" style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <Hash size={16} className="text-white/55" />
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="6-digit code" inputMode="numeric" className="w-full bg-transparent text-white placeholder:text-white/40 focus:outline-none" />
            </div>
            {errorMessage && <p className="w-full text-left text-[13px] font-semibold text-red-400">{errorMessage}</p>}
            <button
              onClick={verify}
              disabled={!canVerify}
              className="flex h-[54px] w-full items-center justify-center rounded-2xl text-[17px] font-semibold text-white disabled:opacity-45"
              style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)" }}
            >
              {isLoading ? "…" : "Verify & continue"}
            </button>
            <button onClick={() => { setStep("email"); setCode(""); setErrorMessage(null); }} className="text-[13px] font-semibold text-white/70">
              Use a different email
            </button>
          </div>
        )}

        {step === "newPassword" && (
          <div className="flex flex-col items-center gap-4 text-center">
            <ShieldCheck size={32} style={{ color: "#A79BD0" }} />
            <h2 className="text-[22px] font-semibold text-white">Set a new password</h2>
            <p className="text-[14px] text-white/70">Choose a new password for your account (at least 6 characters).</p>
            <div className="flex h-[54px] w-full items-center gap-3 rounded-2xl px-4" style={{ background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <Lock size={16} className="text-white/55" />
              <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password" className="w-full bg-transparent text-white placeholder:text-white/40 focus:outline-none" />
            </div>
            {errorMessage && <p className="w-full text-left text-[13px] font-semibold text-red-400">{errorMessage}</p>}
            <button
              onClick={save}
              disabled={!canSave}
              className="flex h-[54px] w-full items-center justify-center rounded-2xl text-[17px] font-semibold text-white disabled:opacity-45"
              style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)" }}
            >
              {isLoading ? "…" : "Save new password"}
            </button>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center gap-4 py-2 text-center">
            <ShieldCheck size={36} style={{ color: "#43E97B" }} />
            <h2 className="text-[22px] font-semibold text-white">Password updated</h2>
            <p className="text-[14px] text-white/70">You're all set. Continue into Romiia.</p>
            <button
              onClick={onClose}
              className="flex h-[54px] w-full items-center justify-center rounded-2xl text-[17px] font-semibold text-white"
              style={{ background: "linear-gradient(90deg, #A585A0, #A79BD0)" }}
            >
              Continue
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
