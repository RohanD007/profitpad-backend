import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, CreditCard, Globe, LogOut, Megaphone } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { AppShell } from "@/components/AppShell";
import { GradientText, useEntranceStagger, usePressBounce } from "@/components/Brand";
import { GRADIENTS, BRAND } from "@/lib/theme";
import { connectHatchable, disconnectHatchable, hatchableStatus } from "@/lib/hatchable";
import { connectReddit, disconnectReddit, redditStatus, RedditNotConfiguredError } from "@/lib/reddit";
import { startStripeConnectOnboarding, disconnectStripe, stripeConnectStatus } from "@/lib/stripeConnect";

export default function AccountSettings() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mainRef = useRef<HTMLElement>(null);
  const signOutBounce = usePressBounce<HTMLButtonElement>();
  useEntranceStagger(mainRef, ".acct-reveal", []);

  const [hatchToken, setHatchToken] = useState("");
  const [hatchConnected, setHatchConnected] = useState(false);
  const [hatchBusy, setHatchBusy] = useState(false);
  const [hatchNote, setHatchNote] = useState<string | null>(null);

  const [redditConnected, setRedditConnected] = useState(false);
  const [redditUsername, setRedditUsername] = useState<string | null>(null);
  const [redditBusy, setRedditBusy] = useState(false);
  const [redditNote, setRedditNote] = useState<string | null>(null);

  const [stripeConnected, setStripeConnected] = useState(false);
  const [stripeChargesEnabled, setStripeChargesEnabled] = useState(false);
  const [stripeBusy, setStripeBusy] = useState(false);
  const [stripeNote, setStripeNote] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    hatchableStatus(user.id).then((s) => setHatchConnected(s.connected));
    redditStatus(user.id).then((s) => { setRedditConnected(s.connected); setRedditUsername(s.username); });
    stripeConnectStatus(user.id).then((s) => { setStripeConnected(s.connected); setStripeChargesEnabled(s.chargesEnabled); });
  }, [user]);

  useEffect(() => {
    const status = searchParams.get("reddit");
    if (!status) return;
    if (status === "connected") {
      setRedditNote("Connected. The Agent can now draft posts for you to approve.");
      if (user) redditStatus(user.id).then((s) => { setRedditConnected(s.connected); setRedditUsername(s.username); });
    } else if (status === "error") {
      setRedditNote(searchParams.get("reddit_message") || "Couldn't connect Reddit — try again.");
    }
    const next = new URLSearchParams(searchParams);
    next.delete("reddit");
    next.delete("reddit_message");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  useEffect(() => {
    const status = searchParams.get("stripe_connect");
    if (!status) return;
    if (status === "success") {
      setStripeNote("Connected. Set a price on any idea's Build It sheet and real customer payments go straight to your Stripe account.");
      if (user) stripeConnectStatus(user.id).then((s) => { setStripeConnected(s.connected); setStripeChargesEnabled(s.chargesEnabled); });
    } else if (status === "error") {
      // stripe-connect-oauth-callback passes back WHY it failed via ?detail=
      // — surface it instead of a generic message so a real failure (bad
      // secrets, expired nonce, Stripe-side denial) is actually diagnosable
      // from the UI instead of requiring a dive into function logs.
      const detail = searchParams.get("detail");
      const reasons: Record<string, string> = {
        access_denied: "You declined the connection on Stripe's screen.",
        missing_params: "Stripe didn't send back what we needed — try connecting again.",
        not_configured: "Stripe Connect isn't fully set up on Romiia's side yet (missing a secret) — this is on us, not you.",
        invalid_state: "That connection attempt expired or was started twice — try connecting again from a single tab.",
        exchange_failed: "Stripe rejected the connection request — this usually means a Romiia-side config issue (client ID/secret), not something wrong on your end.",
        unknown: "Something unexpected went wrong — try again.",
      };
      setStripeNote(`Couldn't connect Stripe — ${reasons[detail ?? ""] ?? `try again.${detail ? ` (${detail})` : ""}`}`);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("stripe_connect");
    next.delete("detail");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const onConnectHatchable = async () => {
    if (!user) return;
    setHatchBusy(true);
    setHatchNote(null);
    try {
      await connectHatchable(user.id, hatchToken);
      setHatchConnected(true);
      setHatchToken("");
      setHatchNote("Connected. Deploy any idea from its Build It sheet to get a free hatchable.site URL.");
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
      setHatchNote("Disconnected. Ideas you've already deployed stay live on Hatchable.");
    } finally {
      setHatchBusy(false);
    }
  };

  const onConnectReddit = async () => {
    setRedditBusy(true);
    setRedditNote(null);
    try {
      await connectReddit();
    } catch (err) {
      setRedditNote(err instanceof RedditNotConfiguredError ? err.message : err instanceof Error ? err.message : "Couldn't connect Reddit.");
      setRedditBusy(false);
    }
  };

  const onDisconnectReddit = async () => {
    if (!user) return;
    setRedditBusy(true);
    try {
      await disconnectReddit(user.id);
      setRedditConnected(false);
      setRedditUsername(null);
      setRedditNote("Disconnected.");
    } finally {
      setRedditBusy(false);
    }
  };

  const onConnectStripe = async () => {
    setStripeBusy(true);
    setStripeNote(null);
    try {
      await startStripeConnectOnboarding();
    } catch (err) {
      setStripeNote(err instanceof Error ? err.message : "Couldn't connect Stripe.");
      setStripeBusy(false);
    }
  };

  const onDisconnectStripe = async () => {
    setStripeBusy(true);
    try {
      await disconnectStripe();
      setStripeConnected(false);
      setStripeChargesEnabled(false);
      setStripeNote("Disconnected. Any idea's checkout is paused until you reconnect.");
    } catch (err) {
      setStripeNote(err instanceof Error ? err.message : "Couldn't disconnect — try again.");
    } finally {
      setStripeBusy(false);
    }
  };

  const onSignOut = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <AppShell activeTab="profile">
      <main ref={mainRef} className="container relative z-10 max-w-lg pb-8 pt-6">
        <button onClick={() => navigate("/app/profile")} className="acct-reveal mb-5 flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.12] text-white">
          <ChevronLeft size={17} />
        </button>
        <span className="acct-reveal mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/40">Security</span>
        <h1 className="acct-reveal mb-6 text-[26px] font-semibold tracking-tight">
          <GradientText gradient={GRADIENTS.titleAlt}>Account Settings</GradientText>
        </h1>

        <div className="flex flex-col gap-3">
          <div className="acct-reveal flex items-center justify-between gap-2 rounded-2xl bg-white/[0.05] px-4 py-3" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <p className="truncate text-[13.5px] font-medium text-white">{user?.email}</p>
            <p className="shrink-0 text-[11px] font-medium text-white/45">E2E encrypted</p>
          </div>

          {/* Hatchable */}
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #7EE8FA, #7E70B4)" }}>
                <Globe size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-white">Free domain (Hatchable)</p>
                <p className="truncate text-[11.5px] font-medium text-white/45">Deploy any idea to a real hatchable.site URL</p>
              </div>
              {hatchConnected && (
                <button onClick={onDisconnectHatchable} disabled={hatchBusy} className="shrink-0 rounded-full bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white/80 disabled:opacity-50">
                  Disconnect
                </button>
              )}
            </div>
            {!hatchConnected && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="password"
                  value={hatchToken}
                  onChange={(e) => setHatchToken(e.target.value)}
                  placeholder="Paste Hatchable API token"
                  className="min-w-0 flex-1 rounded-xl bg-white/[0.06] px-3 py-2 text-[12.5px] text-white placeholder:text-white/35"
                  style={{ border: "1px solid rgba(255,255,255,0.12)" }}
                />
                <button
                  onClick={onConnectHatchable}
                  disabled={hatchBusy || !hatchToken.trim()}
                  className="shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
                  style={{ background: GRADIENTS.primaryButton }}
                >
                  {hatchBusy ? "…" : "Connect"}
                </button>
              </div>
            )}
            {hatchNote && <p className="mt-2 text-[11.5px] font-medium leading-snug text-white/55">{hatchNote}</p>}
          </div>

          {/* Stripe */}
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #635BFF, #43E97B)" }}>
                <CreditCard size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-white">Payments (Stripe)</p>
                <p className="truncate text-[11.5px] font-medium text-white/45">
                  {stripeConnected
                    ? "Money goes straight to your account"
                    : "Real checkout for anything your generated apps sell"}
                </p>
              </div>
              {stripeConnected ? (
                <button onClick={onDisconnectStripe} disabled={stripeBusy} className="shrink-0 rounded-full bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white/80 disabled:opacity-50">
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={onConnectStripe}
                  disabled={stripeBusy}
                  className="shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
                  style={{ background: GRADIENTS.primaryButton }}
                >
                  {stripeBusy ? "Redirecting…" : "Connect"}
                </button>
              )}
            </div>
            {stripeConnected && (
              <p className="mt-2 text-[11.5px] font-semibold" style={{ color: stripeChargesEnabled ? BRAND.green : "#F5A623" }}>
                {stripeChargesEnabled ? "Ready to accept payments" : "Finish setup in Stripe to accept payments"}
              </p>
            )}
            {stripeNote && <p className="mt-2 text-[11.5px] font-medium leading-snug text-white/55">{stripeNote}</p>}
          </div>

          {/* Reddit */}
          <div className="acct-reveal rounded-2xl bg-white/[0.05] px-4 py-3.5" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] text-white" style={{ background: "linear-gradient(135deg, #FF8A65, #A585A0)" }}>
                <Megaphone size={14} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold text-white">
                  Reddit{redditConnected && redditUsername ? ` · u/${redditUsername}` : ""}
                </p>
                <p className="truncate text-[11.5px] font-medium text-white/45">Agent drafts posts, you approve every one</p>
              </div>
              {redditConnected ? (
                <button onClick={onDisconnectReddit} disabled={redditBusy} className="shrink-0 rounded-full bg-white/10 px-3.5 py-2 text-[12px] font-semibold text-white/80 disabled:opacity-50">
                  Disconnect
                </button>
              ) : (
                <button
                  onClick={onConnectReddit}
                  disabled={redditBusy}
                  className="shrink-0 rounded-full px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
                  style={{ background: GRADIENTS.primaryButton }}
                >
                  {redditBusy ? "…" : "Connect"}
                </button>
              )}
            </div>
            {redditNote && <p className="mt-2 text-[11.5px] font-medium leading-snug text-white/55">{redditNote}</p>}
          </div>

          <button
            ref={signOutBounce.ref}
            onClick={() => { signOutBounce.onTap(); onSignOut(); }}
            className="acct-reveal mt-2 flex h-[52px] items-center justify-center gap-2 rounded-full bg-white/10 text-[14.5px] font-semibold text-white"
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
